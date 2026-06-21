<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Support\SellerPresenter;

/**
 * Lista as lojas para o painel admin. Suporta filtro por ?status= e
 * paginação simples (?limit, ?offset). Pendentes primeiro para o admin
 * achar rápido o que precisa aprovar.
 */
class ListSellersController extends AbstractAdminController
{
    protected const MAX_LIMIT = 100;

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $params = $request->getQueryParams();

        $query = Seller::query()->with('user')->withCount('products');

        $status = (string) ($params['status'] ?? '');
        if (in_array($status, Seller::STATUSES, true)) {
            $query->where('status', $status);
        }

        $total = (clone $query)->count();

        $limit  = max(1, min(self::MAX_LIMIT, (int) ($params['limit'] ?? 50)));
        $offset = max(0, (int) ($params['offset'] ?? 0));

        /** @var \Illuminate\Database\Eloquent\Collection<int, Seller> $sellers */
        $sellers = $query
            ->orderByDesc('created_at')
            ->offset($offset)
            ->limit($limit)
            ->get();

        return new JsonResponse([
            'data' => $sellers->map(fn (Seller $s) => SellerPresenter::forAdmin($s))->all(),
            'meta' => [
                'total'  => $total,
                'limit'  => $limit,
                'offset' => $offset,
            ],
        ]);
    }
}
