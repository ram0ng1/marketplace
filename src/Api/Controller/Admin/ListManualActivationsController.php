<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;

class ListManualActivationsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $status = (string) ($q['status'] ?? 'pending');
        if (! in_array($status, ['pending', 'activated', 'all'], true)) {
            $status = 'pending';
        }
        $search = trim((string) ($q['search'] ?? ''));
        $limit  = min(200, max(1, (int) ($q['limit']  ?? 50)));
        $offset = max(0, (int) ($q['offset'] ?? 0));

        $base = Order::with('user', 'activation')
            ->where('payment_status', 'paid')
            ->whereNotIn('status', ['Cancelled', 'Refunded'])
            ->whereHas('items.product', fn ($p) => $p
                ->where('type', 'service')
                ->where('manual_activation', true))
            ->where(fn ($w) => $w
                ->whereDoesntHave('subscriptions')
                ->orWhereHas('subscriptions', fn ($s) => $s->where('status', '!=', 'cancelled')));

        $countPending   = (clone $base)
            ->where(fn ($w) => $w
                ->whereDoesntHave('activation')
                ->orWhereHas('activation', fn ($a) => $a->where('status', 'pending')))
            ->count();
        $countActivated = (clone $base)
            ->whereHas('activation', fn ($a) => $a->where('status', 'activated'))
            ->count();

        $query = clone $base;
        if ($status === 'pending') {
            $query->where(fn ($w) => $w
                ->whereDoesntHave('activation')
                ->orWhereHas('activation', fn ($a) => $a->where('status', 'pending')));
        } elseif ($status === 'activated') {
            $query->whereHas('activation', fn ($a) => $a->where('status', 'activated'));
        }

        if ($search !== '') {
            $s = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search) . '%';
            $query->where(fn ($w) => $w
                ->where('reference', 'like', $s)
                ->orWhere('full_name', 'like', $s)
                ->orWhere('email', 'like', $s));
        }

        $total = match (true) {
            $search !== '' || $status === 'all' => (clone $query)->count(),
            $status === 'pending'               => $countPending,
            default                             => $countActivated,
        };
        $rows  = $query->orderByDesc('created_at')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->map(function ($o) {
                $act = $o->activation;
                $actStatus = $act?->status ?? 'pending';
                return [
                    'id'             => $o->id,
                    'reference'      => $o->reference,
                    'customer'       => $o->user?->username ?? $o->full_name,
                    'email'          => $o->email,
                    'total'          => (float) $o->total,
                    'order_status'   => $o->status,
                    'created_at'     => $o->created_at?->toIso8601String(),
                    'paid_at'        => $o->paid_at?->toIso8601String(),
                    'activation' => [
                        'status'       => $actStatus,
                        'activated_at' => $act?->activated_at?->toIso8601String(),
                        'age_hours'    => $o->paid_at
                            ? max(0, (int) round((time() - $o->paid_at->timestamp) / 3600))
                            : null,
                    ],
                ];
            });

        return new JsonResponse([
            'data'   => $rows,
            'total'  => $total,
            'counts' => [
                'pending'   => $countPending,
                'activated' => $countActivated,
            ],
        ]);
    }
}
