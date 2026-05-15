<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Foundation\ValidationException;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\RefundRequest;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

/**
 * PATCH /api/marketplace/admin/refund-requests/{id}
 *   body: {
 *     action: 'approve' | 'deny',
 *     admin_response: string,
 *     refund_amount?: float,        (default: total da order/item)
 *     trigger_stripe?: bool,        (chama Stripe pra processar refund)
 *     revoke_license?: bool,        (revoga licença vinculada)
 *   }
 *
 * Aprovar: opcionalmente dispara Stripe refund + revoga licença + atualiza
 * order.payment_status pra 'refunded'. Recusar: só salva resposta.
 *
 * Não tem rollback automático se Stripe falhar — admin vê o erro e decide
 * se trata fora ou cancela a aprovação manualmente.
 */
class DecideRefundRequestController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LicenseNotifier $notifier,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $body = (array) $request->getParsedBody();

        $action = (string) ($body['action'] ?? '');
        $response = trim((string) ($body['admin_response'] ?? ''));

        if (! in_array($action, ['approve', 'deny'], true)) {
            return new JsonResponse(['error' => 'invalid_action'], 422);
        }
        if (mb_strlen($response) < 5) {
            throw new ValidationException(['admin_response' => 'too_short']);
        }

        $req = RefundRequest::with('order.items', 'orderItem')->find($id);
        if (! $req) throw new RouteNotFoundException();
        if (! $req->isPending()) {
            return new JsonResponse(['error' => 'already_decided', 'status' => $req->status], 422);
        }

        $req->admin_response = $response;
        $req->decided_by     = $actor->id;
        $req->decided_at     = Carbon::now();

        if ($action === 'deny') {
            $req->status = RefundRequest::STATUS_DENIED;
            $req->save();
            $this->logger->info('[marketplace] refund denied', [
                'request_id' => $req->id, 'admin_id' => $actor->id,
            ]);
            return $this->json($req);
        }

        // ─── APPROVE ───────────────────────────────────────────────
        $req->status = RefundRequest::STATUS_APPROVED;

        // Valor: server-side cap obrigatório (CLAUDE.md §38.3 / §38.7).
        // Mesmo numa rota admin, monetary values nunca devem ser lidos
        // diretamente do body sem clamp — admin compromised / CSRF / typo
        // não devem conseguir over-refund (Stripe rejeita amount > charge,
        // mas under-refund disfarçado de "full" também causa estado
        // inconsistente onde Order vira 'refunded' com apenas $0.01 reembolsado).
        $maxRefundable = $req->orderItem
            ? (float) ($req->orderItem->price * $req->orderItem->quantity)
            : (float) $req->order->total;

        if (isset($body['refund_amount'])) {
            $requested = (float) $body['refund_amount'];
            if ($requested <= 0) {
                return new JsonResponse(['error' => 'invalid_amount'], 422);
            }
            // Clamp ao máximo permitido pelo escopo (item OU order).
            $amount = min($requested, $maxRefundable);
        } else {
            $amount = $maxRefundable;
        }
        $req->refund_amount = $amount;

        // 1. Stripe refund (opcional — admin pode reembolsar fora do Stripe)
        if (! empty($body['trigger_stripe']) && $req->order?->stripe_payment_intent) {
            try {
                // Idempotency key estável por solicitação — clique duplo no
                // botão "Aprovar" ou retry de rede dentro da janela do
                // Stripe (~24h) NÃO duplica o refund (Stripe retorna o
                // refund original com o mesmo id).
                $refundId = $this->stripe->refundPaymentIntent(
                    $req->order->stripe_payment_intent,
                    $amount,
                    'requested_by_customer',
                    'refund-request-'.$req->id,
                );
                $req->stripe_refund_id = $refundId;
            } catch (\Throwable $e) {
                $this->logger->error('[marketplace] stripe refund failed', [
                    'request_id' => $req->id, 'error' => $e->getMessage(),
                ]);
                return new JsonResponse([
                    'error' => 'stripe_refund_failed',
                    'message' => $e->getMessage(),
                ], 502);
            }
        }

        // 2. Atualiza Order: full refund vira 'refunded'; parcial fica 'paid'
        if ($req->order && abs($amount - (float) $req->order->total) < 0.01) {
            $req->order->payment_status = 'refunded';
            $req->order->status = 'Refunded';
            $req->order->save();
        }

        // 3. Revoga licença (manual: revoked_by_admin = true → cliente não
        // pode regenerar). Push imediato pro cliente desligar a extensão.
        if (! empty($body['revoke_license'])) {
            $this->revokeRelatedLicenses($req);
            $req->revoked_license = true;
        }

        $req->save();

        $this->logger->info('[marketplace] refund approved', [
            'request_id' => $req->id, 'admin_id' => $actor->id,
            'amount' => $amount, 'stripe' => $req->stripe_refund_id,
        ]);

        return $this->json($req);
    }

    /**
     * Revoga assinaturas e licenças one-time vinculadas ao item (ou todos
     * os itens se for refund do pedido inteiro).
     */
    protected function revokeRelatedLicenses(RefundRequest $req): void
    {
        $items = $req->order_item_id
            ? collect([$req->orderItem])->filter()
            : ($req->order?->items ?? collect());

        foreach ($items as $item) {
            // Subscription vinculada (recorrente)
            $sub = Subscription::where('order_id', $req->order_id)
                ->where('product_id', $item->product_id)
                ->first();
            if ($sub && $sub->license_revoked_at === null) {
                $sub->license_revoked_at = Carbon::now();
                $sub->revoked_by_admin = true;
                $sub->save();
                // notifyRevokedAll: empurra revoke pra TODOS os domínios
                // ativados, não só o mais recente. Sem isso, licenças
                // ativadas em N sites (license_max_domains > 1) deixam
                // N-1 sites usando a licença até o próximo /check
                // natural (F-015).
                $this->notifier->notifyRevokedAll($sub, 'refunded');
            }

            // OrderItem (one-time)
            if ($item instanceof OrderItem && $item->license_revoked_at === null) {
                $item->license_revoked_at = Carbon::now();
                $item->revoked_by_admin = true;
                $item->save();
                $this->notifier->notifyRevokedAll($item, 'refunded');
            }
        }
    }

    protected function json(RefundRequest $req): JsonResponse
    {
        return new JsonResponse(['data' => [
            'id'              => $req->id,
            'status'          => $req->status,
            'admin_response'  => $req->admin_response,
            'refund_amount'   => $req->refund_amount !== null ? (float) $req->refund_amount : null,
            'stripe_refund_id' => $req->stripe_refund_id,
            'revoked_license' => $req->revoked_license,
            'decided_at'      => $req->decided_at?->toIso8601String(),
        ]]);
    }
}
