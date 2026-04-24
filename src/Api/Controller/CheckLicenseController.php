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
 * body: key=xxx&package=vendor/name&domain=site.com
 *
 * Público — extensão do cliente bate aqui periodicamente. Retorna se a
 * licença ainda é válida para o pacote especificado.
 *
 * Aproveita para gravar o domínio e last_checked_at (auditoria do admin).
 */
class CheckLicenseController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $body    = (array) $request->getParsedBody();
        $key     = trim((string) ($body['key']     ?? ''));
        $package = trim((string) ($body['package'] ?? ''));
        $domain  = trim((string) ($body['domain']  ?? ''));

        if ($key === '') {
            return $this->respond(false, 'missing_key');
        }

        $sub = Subscription::with('product')->where('license_key', $key)->first();
        if ($sub) {
            return $this->checkSubscription($sub, $package, $domain);
        }

        $item = OrderItem::with('order', 'product')->where('license_key', $key)->first();
        if ($item) {
            return $this->checkOrderItem($item, $package, $domain);
        }

        return $this->respond(false, 'not_found');
    }

    protected function checkSubscription(Subscription $sub, string $package, string $domain): JsonResponse
    {
        $this->recordCheck($sub, $domain);

        if ($sub->license_revoked_at) {
            return $this->respond(false, 'revoked', ['kind' => 'subscription', 'package' => $sub->product?->package_name]);
        }

        if ($package !== '' && $sub->product?->package_name && $sub->product->package_name !== $package) {
            return $this->respond(false, 'package_mismatch');
        }

        $valid = in_array($sub->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true);
        $reason = match (true) {
            $sub->status === 'active'    => 'active',
            $sub->status === 'trialing'  => 'trialing',
            $sub->status === 'past_due'  => 'grace',
            $sub->status === 'cancelled' => 'sub_cancelled',
            $sub->status === 'unpaid'    => 'sub_unpaid',
            default                      => 'sub_' . $sub->status,
        };

        return $this->respond($valid, $reason, [
            'kind'                 => 'subscription',
            'package'              => $sub->product?->package_name,
            'expires_at'           => $sub->current_period_end?->toIso8601String(),
            'cancel_at_period_end' => (bool) $sub->cancel_at_period_end,
        ]);
    }

    protected function checkOrderItem(OrderItem $item, string $package, string $domain): JsonResponse
    {
        $this->recordCheck($item, $domain);

        if ($item->license_revoked_at) {
            return $this->respond(false, 'revoked', ['kind' => 'one_time', 'package' => $item->product?->package_name]);
        }

        if ($package !== '' && $item->product?->package_name && $item->product->package_name !== $package) {
            return $this->respond(false, 'package_mismatch');
        }

        $paid = $item->order?->payment_status === 'paid';
        return $this->respond($paid, $paid ? 'paid' : 'not_paid', [
            'kind'    => 'one_time',
            'package' => $item->product?->package_name,
        ]);
    }

    protected function recordCheck($record, string $domain): void
    {
        $record->last_checked_at = Carbon::now();
        if ($domain !== '' && strlen($domain) <= 255) {
            $record->license_domain = $domain;
        }
        $record->save();
    }

    protected function respond(bool $valid, string $reason, array $extra = []): JsonResponse
    {
        return new JsonResponse(array_merge([
            'valid'      => $valid,
            'reason'     => $reason,
            'checked_at' => Carbon::now()->toIso8601String(),
        ], $extra));
    }
}
