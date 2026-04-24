<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * POST /api/marketplace/license/check
 *
 * Body: { key: "mp_lic_xxx", package?: "ramon/foo", domain?: "cliente.com" }
 *
 * Resposta:
 *  {
 *    "valid": bool,
 *    "reason": "active|sub_cancelled|expired|not_paid|package_mismatch|not_found|revoked",
 *    "kind": "subscription|one_time",
 *    "package": "ramon/foo",
 *    "expires_at": "2026-05-24T..." | null,
 *    "grace_until": "2026-06-07T..." | null,
 *    "checked_at": "2026-04-24T..."
 *  }
 *
 * Endpoint público (CSRF isento). Validação baseada SÓ no license_key.
 * Não expõe PII do comprador — só o que a extensão precisa decidir enforcement.
 */
class CheckLicenseController implements RequestHandlerInterface
{
    /** Tempo que uma license past_due/cancelled mantém acesso em grace period */
    private const GRACE_DAYS = 7;

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $body = (array) $request->getParsedBody();
        $key  = trim((string) ($body['key'] ?? ''));
        $pkg  = trim((string) ($body['package'] ?? ''));

        if ($key === '') {
            return $this->respond(false, 'missing_key');
        }

        // 1) Procura em subscriptions
        $sub = Subscription::with('product')->where('license_key', $key)->first();
        if ($sub) {
            $this->touch($sub);
            if ($pkg && $sub->product?->package_name && $sub->product->package_name !== $pkg) {
                return $this->respond(false, 'package_mismatch', 'subscription', $sub->product?->package_name);
            }

            $status = $sub->status;
            $valid  = in_array($status, Subscription::ACTIVE_STATUSES, true);
            $grace  = in_array($status, Subscription::GRACE_STATUSES, true);

            if ($valid) {
                return $this->respond(true, 'active', 'subscription', $sub->product?->package_name, [
                    'expires_at'  => $sub->current_period_end?->toIso8601String(),
                    'cancel_at_period_end' => (bool) $sub->cancel_at_period_end,
                ]);
            }
            if ($grace) {
                $graceUntil = Carbon::now()->addDays(self::GRACE_DAYS);
                return $this->respond(true, 'grace', 'subscription', $sub->product?->package_name, [
                    'expires_at'  => $sub->current_period_end?->toIso8601String(),
                    'grace_until' => $graceUntil->toIso8601String(),
                ]);
            }
            // cancelled, unpaid, incomplete_expired etc.
            return $this->respond(false, 'sub_' . $status, 'subscription', $sub->product?->package_name, [
                'ended_at' => $sub->ended_at?->toIso8601String(),
            ]);
        }

        // 2) Procura em order_items (one-time)
        $item = OrderItem::with('order', 'product')->where('license_key', $key)->first();
        if ($item) {
            $this->touch($item);
            if ($pkg && $item->product?->package_name && $item->product->package_name !== $pkg) {
                return $this->respond(false, 'package_mismatch', 'one_time', $item->product?->package_name);
            }
            if ($item->order?->payment_status !== 'paid') {
                return $this->respond(false, 'not_paid', 'one_time', $item->product?->package_name);
            }
            return $this->respond(true, 'active', 'one_time', $item->product?->package_name);
        }

        return $this->respond(false, 'not_found');
    }

    protected function touch($model): void
    {
        try {
            $model->last_checked_at = Carbon::now();
            $model->save();
        } catch (\Throwable) { /* ignora — não é crítico */ }
    }

    protected function respond(bool $valid, string $reason, ?string $kind = null, ?string $pkg = null, array $extra = []): JsonResponse
    {
        return new JsonResponse(array_merge([
            'valid'      => $valid,
            'reason'     => $reason,
            'kind'       => $kind,
            'package'    => $pkg,
            'expires_at' => null,
            'grace_until'=> null,
            'checked_at' => Carbon::now()->toIso8601String(),
        ], $extra));
    }
}
