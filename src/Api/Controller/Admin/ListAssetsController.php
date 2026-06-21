<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\Product;

class ListAssetsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        $assets = DigitalAsset::with('orderItem.order')
            ->where('product_id', $product->id)
            ->orderBy('id', 'asc')
            ->get();

        $available = 0;
        $claimed   = 0;
        $rows = $assets->map(function (DigitalAsset $a) use (&$available, &$claimed) {
            if ($a->isClaimed()) $claimed++; else $available++;
            return [
                'id'          => $a->id,
                'filename'    => $a->filename,
                'file_size'   => $a->file_size,
                'mime_type'   => $a->mime_type,
                'claimed'     => $a->isClaimed(),
                'claimed_at'  => $a->claimed_at?->toIso8601String(),
                'order_id'    => $a->orderItem?->order_id,
                'order_item'  => $a->claimed_by_order_item_id,
                'buyer_id'    => $a->orderItem?->order?->user_id,
                'created_at'  => $a->created_at?->toIso8601String(),
            ];
        });

        return new JsonResponse(['data' => [
            'available' => $available,
            'claimed'   => $claimed,
            'total'     => $assets->count(),
            'assets'    => $rows->all(),
        ]]);
    }
}
