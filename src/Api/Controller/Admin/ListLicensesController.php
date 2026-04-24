<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;

/**
 * Lista todas as licenças emitidas (subscriptions + one-time orders) que têm
 * license_key setada. Para cada uma mostra user, produto, domínio onde está
 * instalada, última verificação e status efetivo de acesso.
 */
class ListLicensesController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $search = trim((string) ($q['search'] ?? ''));
        $statusFilter = (string) ($q['status'] ?? '');

        $rows = [];

        $subs = Subscription::with('user', 'product')
            ->whereNotNull('license_key')
            ->orderByDesc('id')
            ->get();
        foreach ($subs as $s) {
            $active = $s->license_revoked_at === null
                && in_array($s->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true);
            $displayStatus = $s->license_revoked_at
                ? 'revoked'
                : ($active ? $s->status : ($s->status === 'cancelled' ? 'cancelled' : $s->status));

            $rows[] = [
                'scope'            => 'subscription',
                'id'               => $s->id,
                'user_id'          => $s->user_id,
                'username'         => $s->user?->username,
                'email'            => $s->user?->email,
                'product_id'       => $s->product_id,
                'product_name'     => $s->product?->name,
                'package_name'     => $s->product?->package_name,
                'license_key'      => $s->license_key,
                'license_domain'   => $s->license_domain,
                'last_checked_at'  => Tz::iso($s->last_checked_at),
                'license_revoked_at' => Tz::iso($s->license_revoked_at),
                'stripe_status'    => $s->status,
                'active'           => $active,
                'display_status'   => $displayStatus,
                'current_period_end' => Tz::iso($s->current_period_end),
                'manual'           => $s->stripe_subscription_id === null,
            ];
        }

        $items = OrderItem::with('order.user', 'product')
            ->whereNotNull('license_key')
            ->orderByDesc('id')
            ->get();
        foreach ($items as $it) {
            $paid = $it->order?->payment_status === 'paid';
            $active = $it->license_revoked_at === null && $paid;
            $displayStatus = $it->license_revoked_at
                ? 'revoked'
                : ($paid ? 'active' : 'not_paid');

            $rows[] = [
                'scope'            => 'one_time',
                'id'               => $it->id,
                'user_id'          => $it->order?->user_id,
                'username'         => $it->order?->user?->username ?? $it->order?->full_name,
                'email'            => $it->order?->email,
                'product_id'       => $it->product_id,
                'product_name'     => $it->product_name,
                'package_name'     => $it->product?->package_name,
                'license_key'      => $it->license_key,
                'license_domain'   => $it->license_domain,
                'last_checked_at'  => Tz::iso($it->last_checked_at),
                'license_revoked_at' => Tz::iso($it->license_revoked_at),
                'order_ref'        => $it->order?->reference,
                'active'           => $active,
                'display_status'   => $displayStatus,
            ];
        }

        // Filters
        if ($search !== '') {
            $s = strtolower($search);
            $rows = array_filter($rows, function ($r) use ($s) {
                return stripos((string) $r['username'], $s) !== false
                    || stripos((string) $r['email'],    $s) !== false
                    || stripos((string) $r['package_name'], $s) !== false
                    || stripos((string) $r['license_key'],  $s) !== false
                    || stripos((string) $r['license_domain'], $s) !== false;
            });
        }
        if ($statusFilter !== '') {
            $rows = array_filter($rows, fn ($r) => $r['display_status'] === $statusFilter);
        }

        // Ordena por last_checked_at DESC (nulls last)
        usort($rows, function ($a, $b) {
            $la = $a['last_checked_at'] ?? '';
            $lb = $b['last_checked_at'] ?? '';
            return strcmp($lb, $la);
        });

        return new JsonResponse(['data' => array_values($rows)]);
    }
}
