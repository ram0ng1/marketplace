<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\ActivationValue;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\UserProvisioner;
use Ramon\Marketplace\Subscription;

/**
 * POST /marketplace/admin/orders/{id}/activation
 *
 * Body:
 * {
 *   admin_notes: string,
 *   mark_activated: bool,
 *   values: [
 *     { field_id: int, label: string, value: string }
 *   ]
 * }
 */
class SaveOrderActivationController extends AbstractAdminController
{
    public function __construct(
        protected MarketplaceMailer $mailer,
        protected UserProvisioner $provisioner,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $orderId = (int) ($request->getQueryParams()['order_id'] ?? 0);
        $order   = Order::find($orderId);
        if (! $order) throw new RouteNotFoundException();

        $actor = RequestUtil::getActor($request);
        $body  = (array) $request->getParsedBody();

        [$activation, $justActivated] = $this->upsertActivation($order, $body, (int) $actor->id);
        $this->syncValues($activation, (array) ($body['values'] ?? []));
        $activation->load('values', 'order');

        if ($justActivated) {
            $this->linkActivationToUser($order);
            $this->sendDeliveredEmail($activation);
        }

        return new JsonResponse(['data' => $this->mapActivation($activation, $order)]);
    }

    /**
     * Carrega ou cria a `OrderActivation` do pedido, aplica `admin_notes` e —
     * se `mark_activated=true` e ainda não está ativado — promove para
     * `activated`, marca o pedido como `Delivered` e devolve a flag indicando
     * que a transição aconteceu agora (para disparar email + provisioning).
     *
     * @return array{0: OrderActivation, 1: bool}
     */
    protected function upsertActivation(Order $order, array $body, int $actorId): array
    {
        $activation = OrderActivation::firstOrNew(['order_id' => $order->id]);
        if (! $activation->exists) {
            $activation->status = 'pending';
        }
        $activation->admin_notes = (string) ($body['admin_notes'] ?? '');

        $justActivated = false;
        $markActivated = filter_var($body['mark_activated'] ?? false, FILTER_VALIDATE_BOOLEAN);
        if ($markActivated && $activation->status !== 'activated') {
            $activation->status       = 'activated';
            $activation->activated_by = $actorId;
            $activation->activated_at = Carbon::now();
            $justActivated = true;

            $order->status       = 'Delivered';
            $order->delivered_at = Carbon::now();
            $order->save();
        }
        $activation->save();

        return [$activation, $justActivated];
    }

    /**
     * Sincroniza as `ActivationValue` do payload — cria/atualiza pelas chaves
     * `(activation_id, field_id)` e apaga as que não vieram no body. Labels
     * vazios são ignorados (impossibilita row órfã sem rótulo).
     */
    protected function syncValues(OrderActivation $activation, array $incomingValues): void
    {
        $keptValueIds = [];

        foreach ($incomingValues as $i => $v) {
            $fieldId = isset($v['field_id']) ? (int) $v['field_id'] : null;
            $label   = trim((string) ($v['label'] ?? ''));
            if (! $label) continue;

            $record = $fieldId
                ? ActivationValue::where('activation_id', $activation->id)
                    ->where('field_id', $fieldId)
                    ->first()
                : null;

            if (! $record) {
                $record = new ActivationValue(['activation_id' => $activation->id]);
            }

            $record->field_id   = $fieldId;
            $record->label      = $label;
            $record->value      = (string) ($v['value'] ?? '');
            $record->sort_order = (int) ($v['sort_order'] ?? $i);
            $record->save();

            $keptValueIds[] = $record->id;
        }

        ActivationValue::where('activation_id', $activation->id)
            ->when(! empty($keptValueIds), fn ($q) => $q->whereNotIn('id', $keptValueIds))
            ->delete();
    }

    /**
     * Garante que o pedido tenha `user_id` (provisiona se faltar), propaga o
     * `user_id` para subscriptions órfãs do pedido e completa qualquer
     * subscription que ainda esteja `incomplete`/sem janela de período.
     * Erros aqui NÃO abortam o save da ativação — só logam.
     */
    protected function linkActivationToUser(Order $order): void
    {
        try {
            if (! $order->user_id) {
                $this->provisioner->provisionFromOrder($order);
                $order->refresh();
            }
            if ($order->user_id) {
                Subscription::where('order_id', $order->id)
                    ->whereNull('user_id')
                    ->update(['user_id' => $order->user_id]);
            }
            $this->completePendingSubscriptions($order);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] activation user-link failed: ' . $e->getMessage(), [
                'order_id' => $order->id,
            ]);
        }
    }

    protected function completePendingSubscriptions(Order $order): void
    {
        $now = Carbon::now();
        $subs = Subscription::with('product')->where('order_id', $order->id)->get();

        foreach ($subs as $sub) {
            $changed = false;
            if ($sub->status === 'incomplete') {
                $sub->status = 'active';
                $changed = true;
            }
            if (! $sub->current_period_start) {
                $sub->current_period_start = $now;
                $changed = true;
            }
            if (! $sub->current_period_end) {
                $cycle = $sub->product?->billing_cycle ?? 'monthly';
                $sub->current_period_end = $cycle === 'yearly'
                    ? $now->copy()->addYear()
                    : $now->copy()->addMonth();
                $changed = true;
            }
            if ($changed) $sub->save();
        }
    }

    protected function sendDeliveredEmail(OrderActivation $activation): void
    {
        try {
            $activation->load('order', 'values');
            $this->mailer->sendActivationDelivered($activation);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] activation email failed: ' . $e->getMessage());
        }
    }

    protected function mapActivation(OrderActivation $activation, Order $order): array
    {
        return [
            'id'           => $activation->id,
            'status'       => $activation->status,
            'admin_notes'  => $activation->admin_notes,
            'activated_at' => $activation->activated_at?->toIso8601String(),
            'values'       => $activation->values->map(fn ($vv) => [
                'id'         => $vv->id,
                'field_id'   => $vv->field_id,
                'label'      => $vv->label,
                'value'      => $vv->value,
                'image_path' => $vv->image_path,
                'image_url'  => $vv->image_path
                    ? '/assets/marketplace/activation/' . basename($vv->image_path)
                    : null,
                'sort_order' => $vv->sort_order,
            ]),
            'order_status' => $order->status,
        ];
    }
}
