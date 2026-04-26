<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;

/**
 * GET /marketplace/admin/manual-activations
 *
 * Query:
 *   status:  pending | activated | all (default: pending)
 *   search:  filtra por reference/email/cliente
 *   limit, offset
 *
 * Lista apenas pedidos pagos que têm pelo menos 1 item de serviço com
 * manual_activation. Reúne contadores por status pra exibir tabs/badges
 * no admin (quantos pendentes, quantos ativados).
 */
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

        // Base: pedidos pagos que TÊM pelo menos 1 item de serviço com
        // manual_activation. Usa whereHas — mais robusto que JOIN manual.
        // Exclui Orders cancelados/refundados (admin já encerrou) e Orders
        // cuja Subscription correspondente foi cancelada manualmente em
        // /admin → Subscriptions. Sem isso, "Ativações manuais" continuava
        // mostrando pedidos que o admin acabou de encerrar via outra página.
        $base = Order::with('user', 'activation')
            ->where('payment_status', 'paid')
            ->whereNotIn('status', ['Cancelled', 'Refunded'])
            ->whereHas('items.product', fn ($p) => $p
                ->where('type', 'service')
                ->where('manual_activation', true))
            // Se TODAS as Subscriptions deste pedido estão 'cancelled', o
            // admin já encerrou o serviço — esconde da lista. Pedidos sem
            // Subscription (one-time puro) continuam aparecendo normal.
            ->where(fn ($w) => $w
                ->whereDoesntHave('subscriptions')
                ->orWhereHas('subscriptions', fn ($s) => $s->where('status', '!=', 'cancelled')));

        // Contadores totais (independem do filtro de status atual) pra
        // alimentar as tabs internas com badges.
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
            $s = '%' . $search . '%';
            $query->where(fn ($w) => $w
                ->where('reference', 'like', $s)
                ->orWhere('full_name', 'like', $s)
                ->orWhere('email', 'like', $s));
        }

        $total = (clone $query)->count();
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
                        // age_hours: quanto tempo faz desde o pagamento. Útil
                        // pra destacar pedidos parados há muito tempo (SLA).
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
