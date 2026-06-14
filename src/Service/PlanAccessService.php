<?php

namespace Ramon\Marketplace\Service;

use Flarum\Group\Group;
use Flarum\Notification\NotificationSyncer;
use Flarum\User\User;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Notification\PlanActivatedBlueprint;
use Ramon\Marketplace\Notification\PlanCancelledBlueprint;
use Ramon\Marketplace\Notification\PlanSubscribedAdminBlueprint;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Subscription;

/**
 * Motor de planos (tiers). Um plano é um produto com ações: concede um grupo
 * do Flarum (`grants_group_id`) E/OU dispara um webhook externo
 * (`plan_webhook_url`). Reconcilia o estado completo do comprador
 * (idempotente): ele entra nos grupos dos planos que tem ativos — compra única
 * paga OU assinatura ativa/grace — e sai dos demais grupos de plano. As
 * transições de posse (ganhou/perdeu um plano) disparam o webhook do plano com
 * evento `activated`/`cancelled`. As posses ativas ficam memorizadas em
 * `users.preferences` para detectar a transição sem tabela extra. Grupos core
 * (admin/guest/member/mod) nunca são tocados.
 */
class PlanAccessService
{
    // Grupos core do Flarum que a reconciliação de planos NUNCA toca (protege o
    // guest de ser adicionado/removido — é uma allowlist de exclusão, não uma
    // concessão de permissão ao guest). Ver CLAUDE.md §4.
    private const RESERVED_GROUPS = [
        Group::ADMINISTRATOR_ID,
        Group::GUEST_ID, // nosemgrep: flarum-v2-guest-permission-grant
        Group::MEMBER_ID,
        Group::MODERATOR_ID,
    ];

    private const PREF_KEY = 'marketplacePlans';

    public function __construct(
        protected LoggerInterface $logger,
        protected NotificationSyncer $notifications,
    ) {}

    /**
     * Produtos que são planos (têm ao menos uma ação configurada).
     *
     * @return \Illuminate\Support\Collection<int, Product>
     */
    protected function planProducts()
    {
        return Product::query()
            ->where(function ($w) {
                $w->whereNotNull('grants_group_id')
                    ->orWhere(function ($q) {
                        $q->whereNotNull('plan_webhook_url')->where('plan_webhook_url', '!=', '');
                    });
            })
            ->get([
                'id', 'name', 'grants_group_id', 'plan_webhook_url', 'plan_notify',
                'plan_notify_admin', 'plan_email_subject', 'plan_email_body', 'seller_id',
            ]);
    }

    public function syncUser(?User $user): void
    {
        if ($user === null || $user->id === null || $user->isGuest()) {
            return;
        }

        $plans = $this->planProducts();
        if ($plans->isEmpty()) {
            return;
        }

        $entitledPlanIds = $this->entitledPlanProductIds((int) $user->id);

        $this->syncGroups($user, $plans, $entitledPlanIds);
        $this->fireTransitions($user, $plans, $entitledPlanIds);
    }

    /**
     * @param \Illuminate\Support\Collection<int, Product> $plans
     * @param list<int> $entitledPlanIds
     */
    protected function syncGroups(User $user, $plans, array $entitledPlanIds): void
    {
        $groupOf = fn (Product $p) => (int) $p->getAttribute('grants_group_id');

        $allPlanGroups = $plans
            ->map($groupOf)
            ->filter(fn (int $id) => $id > 0 && ! in_array($id, self::RESERVED_GROUPS, true))
            ->unique()
            ->values()
            ->all();
        if ($allPlanGroups === []) {
            return;
        }

        $entitledGroups = $plans
            ->filter(fn (Product $p) => in_array((int) $p->id, $entitledPlanIds, true))
            ->map($groupOf)
            ->filter(fn (int $id) => $id > 0 && ! in_array($id, self::RESERVED_GROUPS, true))
            ->unique()
            ->values()
            ->all();

        $toRemove = array_values(array_diff($allPlanGroups, $entitledGroups));

        try {
            if ($entitledGroups !== []) {
                $user->groups()->syncWithoutDetaching($entitledGroups);
            }
            if ($toRemove !== []) {
                $user->groups()->detach($toRemove);
            }
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] plan group sync failed: '.$e->getMessage(), ['user_id' => $user->id]);
        }
    }

    /**
     * Dispara webhooks de transição comparando a posse atual com a memorizada
     * em preferences, e persiste a nova posse.
     *
     * @param \Illuminate\Support\Collection<int, Product> $plans
     * @param list<int> $entitledPlanIds
     */
    protected function fireTransitions(User $user, $plans, array $entitledPlanIds): void
    {
        $prefs = (array) ($user->preferences ?? []);
        $prev = array_map('intval', (array) ($prefs[self::PREF_KEY] ?? []));

        $added = array_values(array_diff($entitledPlanIds, $prev));
        $removed = array_values(array_diff($prev, $entitledPlanIds));

        if ($added === [] && $removed === [] && array_key_exists(self::PREF_KEY, $prefs)) {
            return;
        }

        $byId = $plans->keyBy('id');
        foreach ($added as $pid) {
            $plan = $byId->get($pid);
            $this->fireWebhook($plan, $user, 'activated');
            $this->notifyTransition($plan, $user, 'activated');
            $this->notifyStaff($plan, $user);
        }
        foreach ($removed as $pid) {
            $plan = $byId->get($pid);
            $this->fireWebhook($plan, $user, 'cancelled');
            $this->notifyTransition($plan, $user, 'cancelled');
        }

        $prefs[self::PREF_KEY] = array_values($entitledPlanIds);
        $user->preferences = $prefs;
        $user->save();
    }

    protected function fireWebhook(?Product $plan, User $user, string $event): void
    {
        if ($plan === null) {
            return;
        }
        $url = trim((string) $plan->getAttribute('plan_webhook_url'));
        if ($url === '' || ! preg_match('#^https?://#i', $url)) {
            return;
        }

        $payload = [
            'event'    => $event,
            'plan_id'  => (int) $plan->id,
            'plan'     => (string) $plan->name,
            'user_id'  => (int) $user->id,
            'username' => (string) $user->username,
            'at'       => gmdate('c'),
        ];

        try {
            $client = new \GuzzleHttp\Client(['timeout' => 5, 'connect_timeout' => 3]);
            $client->post($url, ['json' => $payload, 'http_errors' => false]);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] plan webhook failed: '.$e->getMessage(), [
                'plan_id' => $plan->id,
                'event'   => $event,
            ]);
        }
    }

    /**
     * Envia ao próprio assinante o aviso in-app + e-mail da transição de plano,
     * gated pelo toggle `plan_notify` do plano. O destinatário é o próprio
     * usuário, então a checagem de visibilidade do subject é trivial. Uma falha
     * de notificação não pode abortar a reconciliação de grupos: log e segue.
     */
    protected function notifyTransition(?Product $plan, User $user, string $event): void
    {
        if ($plan === null || ! (bool) $plan->getAttribute('plan_notify')) {
            return;
        }

        $blueprint = $event === 'activated'
            ? new PlanActivatedBlueprint(
                $user,
                (int) $plan->id,
                (string) $plan->name,
                $plan->getAttribute('plan_email_subject'),
                $plan->getAttribute('plan_email_body'),
            )
            : new PlanCancelledBlueprint($user, (int) $plan->id, (string) $plan->name);

        try {
            $this->notifications->sync($blueprint, [$user]);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] plan notification failed: '.$e->getMessage(), [
                'plan_id' => $plan->id,
                'event'   => $event,
            ]);
        }
    }

    /**
     * Avisa a equipe (admins + vendedor do produto, se houver) de que o usuário
     * ganhou o plano, gated pelo toggle `plan_notify_admin`. A lista de
     * destinatários é deduplicada por id e exclui o próprio assinante. Como em
     * notifyTransition, uma falha aqui não pode abortar a reconciliação: log e
     * segue.
     */
    protected function notifyStaff(?Product $plan, User $user): void
    {
        if ($plan === null || ! (bool) $plan->getAttribute('plan_notify_admin')) {
            return;
        }

        try {
            /** @var \Illuminate\Support\Collection<int, User> $recipients */
            $recipients = User::query()
                ->whereHas('groups', fn ($q) => $q->where('group_id', Group::ADMINISTRATOR_ID))
                ->get();

            $sellerId = (int) $plan->getAttribute('seller_id');
            if ($sellerId > 0) {
                $sellerUserId = (int) (Seller::query()->whereKey($sellerId)->value('user_id') ?? 0);
                if ($sellerUserId > 0) {
                    $sellerUser = User::query()->find($sellerUserId);
                    if ($sellerUser !== null) {
                        $recipients->push($sellerUser);
                    }
                }
            }

            $recipients = $recipients
                ->filter(fn (User $u) => (int) $u->id !== (int) $user->id)
                ->unique('id')
                ->values();

            if ($recipients->isEmpty()) {
                return;
            }

            $subscriberName = (string) ($user->display_name ?? $user->username ?? '');
            foreach ($recipients as $recipient) {
                $blueprint = new PlanSubscribedAdminBlueprint(
                    $recipient,
                    (int) $plan->id,
                    (string) $plan->name,
                    $subscriberName,
                );
                $this->notifications->sync($blueprint, [$recipient]);
            }
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] plan staff notification failed: '.$e->getMessage(), [
                'plan_id' => $plan->id,
            ]);
        }
    }

    /**
     * Planos (product ids) que o usuário tem ativos agora — para a UI marcar o
     * "plano atual". Vazio para guest.
     *
     * @return list<int>
     */
    public function currentPlanIds(?User $user): array
    {
        if ($user === null || $user->id === null || $user->isGuest()) {
            return [];
        }
        return $this->entitledPlanProductIds((int) $user->id);
    }

    /**
     * Planos (product ids) a que o usuário tem direito agora: compra única paga
     * + assinatura ativa/grace.
     *
     * @return list<int>
     */
    protected function entitledPlanProductIds(int $userId): array
    {
        $paidOrderIds = Order::query()
            ->where('user_id', $userId)
            ->where('payment_status', 'paid')
            ->pluck('id')
            ->all();

        $oneTime = [];
        if ($paidOrderIds !== []) {
            $purchasedProductIds = OrderItem::query()
                ->whereIn('order_id', $paidOrderIds)
                ->pluck('product_id')
                ->all();

            $oneTime = Product::query()
                ->where('billing_cycle', 'one_time')
                ->whereIn('id', $purchasedProductIds)
                ->where(fn ($w) => $w->whereNotNull('grants_group_id')
                    ->orWhere(fn ($q) => $q->whereNotNull('plan_webhook_url')->where('plan_webhook_url', '!=', '')))
                ->pluck('id')
                ->map(fn ($v) => (int) $v)
                ->all();
        }

        $activeStatuses = [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES];
        $sub = Subscription::query()
            ->where('user_id', $userId)
            ->whereIn('status', $activeStatuses)
            ->pluck('product_id')
            ->map(fn ($v) => (int) $v)
            ->all();

        return array_values(array_unique([...$oneTime, ...$sub]));
    }
}
