<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\ActivationField;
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
 *   mark_activated: bool,   // se true: muda status → activated e order.status → Delivered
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

        $activation = OrderActivation::firstOrNew(['order_id' => $orderId]);
        if (! $activation->exists) {
            $activation->status = 'pending';
        }
        $activation->admin_notes = (string) ($body['admin_notes'] ?? '');

        // Detecta a transição pending → activated NESTA chamada (não o estado
        // final). Sem isso, qualquer save subsequente após "activated" também
        // dispararia o e-mail de novo. Aqui $activation->status reflete o
        // valor antigo (ainda não persistimos).
        $justActivated = false;

        $rawMark = $body['mark_activated'] ?? false;
        $markActivated = filter_var($rawMark, FILTER_VALIDATE_BOOLEAN);
        if ($markActivated && $activation->status !== 'activated') {
            $activation->status       = 'activated';
            $activation->activated_by = $actor->id;
            $activation->activated_at = Carbon::now();
            $justActivated = true;

            // Marca pedido como entregue
            $order->status       = 'Delivered';
            $order->delivered_at = Carbon::now();
            $order->save();
        }

        $activation->save();

        // Upsert dos valores dos campos
        $incomingValues = (array) ($body['values'] ?? []);
        $keptValueIds   = [];

        foreach ($incomingValues as $i => $v) {
            $fieldId = isset($v['field_id']) ? (int) $v['field_id'] : null;
            $label   = trim((string) ($v['label'] ?? ''));
            if (! $label) continue;

            // Tenta reusar o registro existente para esse field_id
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
            // image_path: não tocamos aqui — é gerenciado pelo upload controller
            $record->save();

            $keptValueIds[] = $record->id;
        }

        // Remove valores que sumiram do payload
        ActivationValue::where('activation_id', $activation->id)
            ->when(! empty($keptValueIds), fn ($q) => $q->whereNotIn('id', $keptValueIds))
            ->delete();

        $activation->load('values', 'order');

        // ── Vinculação de user no momento da ativação ────────────────────
        // Cenário: cliente comprou como guest e/ou admin demorou pra ativar.
        // Sem user_id, o cliente NÃO consegue ver o pedido em /my/orders e
        // qualquer Subscription criada pelo Stripe webhook fica órfã (o
        // upsertSubscriptionFromObject usa $order->user_id como fallback).
        //
        // Provisionamos AGORA (idempotente: retorna null se já tem user_id
        // ou se auto_create_user está desligado). Isso garante que o e-mail
        // de ativação chegue numa conta utilizável e o pedido apareça na
        // área do cliente assim que ele logar.
        if ($justActivated) {
            try {
                if (! $order->user_id) {
                    $this->provisioner->provisionFromOrder($order);
                    $order->refresh(); // pega o user_id atribuído
                }
                // Linka qualquer Subscription deste pedido ao user (pode estar
                // null porque o webhook chegou antes de o user existir).
                if ($order->user_id) {
                    Subscription::where('order_id', $order->id)
                        ->whereNull('user_id')
                        ->update(['user_id' => $order->user_id]);
                }
                // Promove Subscription "incomplete" (criada pelo OrderObserver
                // como placeholder até a ativação manual) para "active" agora
                // que o admin liberou. Sem isso, /my/subscriptions filtra fora
                // (filter "Ativas" só inclui active/trialing/past_due).
                // Também preenche current_period_start/end se faltar — cobre
                // subs criadas antes deste fix (NULL → "Renova em DATA" some).
                $now = Carbon::now();
                $subs = Subscription::with('product')
                    ->where('order_id', $order->id)
                    ->get();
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
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] activation user-link failed: ' . $e->getMessage(), [
                    'order_id' => $order->id,
                ]);
            }
        }

        // E-mail ao cliente — só na transição pending→activated, e só APÓS
        // os values estarem persistidos (caso contrário o corpo iria vazio).
        // Falha no envio não bloqueia a ativação: o admin já clicou ativar,
        // o pedido está entregue. A falha vai pro NotificationLog.
        if ($justActivated) {
            try {
                // Recarrega para garantir que o e-mail tem o order atualizado
                // (com user_id recém-atribuído).
                $activation->load('order', 'values');
                $this->mailer->sendActivationDelivered($activation);
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] activation email failed: ' . $e->getMessage());
            }
        }

        return new JsonResponse(['data' => [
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
        ]]);
    }
}
