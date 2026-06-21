<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\SellerReview;

/**
 * Lista as avaliações de vendedores para moderação. Filtra por status
 * (`pending`/`approved`); pendentes primeiro por padrão. Inclui loja e autor.
 */
class ListSellerReviewsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $status = (string) ($q['status'] ?? 'pending');

        $query = SellerReview::query()
            ->with('author', 'seller')
            ->orderByDesc('id');

        if ($status === 'pending') {
            $query->where('approved', false);
        } elseif ($status === 'approved') {
            $query->where('approved', true);
        }

        /** @var \Illuminate\Support\Collection<int, SellerReview> $reviews */
        $reviews = $query->limit(200)->get();
        $rows = array_map(fn (SellerReview $r) => [
            'id'          => (int) $r->id,
            'rating'      => (int) $r->rating,
            'body'        => $r->body,
            'approved'    => (bool) $r->approved,
            'created_at'  => $r->created_at?->toIso8601String(),
            'seller'      => $r->seller ? [
                'id'         => (int) $r->seller->id,
                'store_name' => $r->seller->store_name,
                'store_slug' => $r->seller->store_slug,
            ] : null,
            'author'      => $r->author ? [
                'username'     => $r->author->username,
                'display_name' => $r->author->display_name,
            ] : null,
        ], $reviews->all());

        return new JsonResponse(['data' => $rows]);
    }
}
