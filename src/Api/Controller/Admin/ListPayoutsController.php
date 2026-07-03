<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\MarketplacePayout;

/**
 * Ledger de repasses para o admin: lista marketplace_payouts com a loja e o
 * pedido, filtrável por status (held | paid | failed | reversed | cancelled).
 */
class ListPayoutsController extends AbstractAdminController
{
    protected const MAX_LIMIT = 100;
    private const STATUSES = ['held', 'paid', 'failed', 'reversed', 'cancelled'];

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $params = $request->getQueryParams();

        $query = MarketplacePayout::query()->with(['seller', 'order']);

        $status = (string) ($params['status'] ?? '');
        if (in_array($status, self::STATUSES, true)) {
            $query->where('status', $status);
        }

        $total = (clone $query)->count();
        $limit = max(1, min(self::MAX_LIMIT, (int) ($params['limit'] ?? 50)));
        $offset = max(0, (int) ($params['offset'] ?? 0));

        /** @var \Illuminate\Database\Eloquent\Collection<int, MarketplacePayout> $payouts */
        $payouts = $query->orderByDesc('id')->offset($offset)->limit($limit)->get();

        $data = $payouts->map(fn (MarketplacePayout $p) => [
            'id'                     => (int) $p->id,
            'order_id'               => (int) $p->order_id,
            'order_reference'        => $p->order?->reference,
            'seller'                 => $p->seller ? [
                'id'         => (int) $p->seller->id,
                'store_name' => $p->seller->store_name,
            ] : null,
            'amount'                 => (float) $p->amount,
            'application_fee_amount' => (float) $p->application_fee_amount,
            'currency'               => $p->currency,
            'status'                 => $p->status,
            'release_at'             => $p->release_at?->toIso8601String(),
            'stripe_transfer_id'     => $p->stripe_transfer_id,
            'created_at'             => $p->created_at?->toIso8601String(),
        ])->all();

        return new JsonResponse(['data' => $data, 'meta' => ['total' => $total, 'limit' => $limit, 'offset' => $offset]]);
    }
}
