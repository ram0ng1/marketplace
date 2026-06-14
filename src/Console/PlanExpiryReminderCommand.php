<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Flarum\Notification\NotificationSyncer;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Notification\PlanExpiringBlueprint;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\PlanAccessService;
use Ramon\Marketplace\Subscription;

/**
 * Comando agendado que lembra o assinante de que o plano vai expirar. Para cada
 * assinatura ATIVA cujo produto é um plano com `plan_expiry_reminder_days`
 * definido e cujo `current_period_end` cai dentro da janela (N dias a partir de
 * agora), envia o alerta in-app + e-mail (PlanExpiringBlueprint), dispara o
 * webhook `expiring_soon` do plano e marca o ciclo como lembrado.
 *
 * Idempotência por ciclo (§50): o lembrete só sai quando
 * `plan_expiry_reminded_period_end` difere do `current_period_end` atual; ao
 * gravar o valor do ciclo, o lembrete se re-arma sozinho na renovação (quando o
 * EventProcessor avança o período) sem reusar `last_reminder_at` (que o
 * SendRemindersCommand já usa para a dunning de renovação por e-mail).
 *
 * Roda como guest (§20) — só envia notificações ao próprio assinante e dispara
 * webhook, nenhuma mutação que exija privilégio.
 */
class PlanExpiryReminderCommand extends AbstractCommand
{
    // Teto de assinaturas processadas por execução para não martelar o banco nem
    // a fila de e-mails num pico (§50). Se atingido, registra e o restante sai na
    // próxima execução agendada.
    private const MAX_PER_RUN = 300;

    public function __construct(
        protected PlanAccessService $plans,
        protected NotificationSyncer $notifications,
        protected LoggerInterface $logger,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:plan-expiry-reminder')
            ->setDescription('Lembra assinantes de que o plano vai expirar (in-app + e-mail + webhook expiring_soon).');
    }

    protected function fire(): int
    {
        $now = Carbon::now();

        // Planos com lembrete configurado: id => dias. Limita a janela máxima de
        // busca ao maior N entre os planos, para o whereBetween cobrir todos.
        $planDays = Product::query()
            ->where('is_plan', true)
            ->where('active', true)
            ->whereNotNull('plan_expiry_reminder_days')
            ->where('plan_expiry_reminder_days', '>', 0)
            ->pluck('plan_expiry_reminder_days', 'id')
            ->map(fn ($v) => (int) $v)
            ->all();

        if ($planDays === []) {
            $this->info('Marketplace plan expiry reminder: nenhum plano com lembrete configurado.');

            return 0;
        }

        $maxDays = max($planDays);
        $cutoff = (clone $now)->addDays($maxDays);
        $planIds = array_keys($planDays);

        $sent = 0;
        $scanned = 0;
        $capped = false;

        Subscription::with('user')
            ->whereIn('product_id', $planIds)
            ->whereIn('status', Subscription::ACTIVE_STATUSES)
            ->whereNotNull('current_period_end')
            ->whereBetween('current_period_end', [$now, $cutoff])
            ->orderBy('current_period_end')
            ->limit(self::MAX_PER_RUN)
            ->chunk(50, function ($subs) use (&$sent, &$scanned, &$capped, $planDays, $now) {
                foreach ($subs as $sub) {
                    $scanned++;

                    $productId = (int) $sub->product_id;
                    $days = $planDays[$productId] ?? 0;
                    if ($days <= 0) {
                        continue;
                    }

                    $periodEnd = $sub->current_period_end;
                    if ($periodEnd === null) {
                        continue;
                    }

                    // Fora da janela específica deste plano (a busca usa o maior N).
                    if ($periodEnd->gt((clone $now)->addDays($days))) {
                        continue;
                    }

                    // Já lembrado neste ciclo: o valor gravado bate com o período atual.
                    $reminded = $sub->plan_expiry_reminded_period_end;
                    if ($reminded !== null && $reminded->equalTo($periodEnd)) {
                        continue;
                    }

                    $user = $sub->user;
                    if ($user === null || $user->isGuest()) {
                        continue;
                    }

                    $plan = Product::query()->find($productId, ['id', 'name', 'plan_notify']);
                    if ($plan === null) {
                        continue;
                    }

                    // Notificação in-app + e-mail, gated pelo mesmo toggle plan_notify
                    // das demais transições de plano.
                    if ((bool) $plan->getAttribute('plan_notify')) {
                        try {
                            $this->notifications->sync(
                                new PlanExpiringBlueprint($user, $productId, (string) $plan->name, $days),
                                [$user],
                            );
                        } catch (\Throwable $e) {
                            $this->logger->warning('[marketplace] plan expiring notification failed: '.$e->getMessage(), [
                                'subscription_id' => $sub->id,
                                'product_id'      => $productId,
                            ]);
                        }
                    }

                    // Webhook expiring_soon (respeita allowlist + HMAC; best-effort).
                    $this->plans->firePlanEvent($user, $productId, 'expiring_soon');

                    // Marca o ciclo como lembrado (re-arma sozinho na renovação).
                    $sub->plan_expiry_reminded_period_end = $periodEnd;
                    $sub->save();
                    $sent++;
                }

                if ($scanned >= self::MAX_PER_RUN) {
                    $capped = true;
                }
            });

        $msg = "Marketplace plan expiry reminder: sent=$sent scanned=$scanned (max_days=$maxDays)";
        if ($capped) {
            $msg .= ' [LIMITE de '.self::MAX_PER_RUN.' atingido; o restante sai na próxima execução]';
        }
        $this->info($msg);
        $this->logger->info('[marketplace] '.$msg);

        return 0;
    }
}
