<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\CartManager;

class ShowCartController implements RequestHandlerInterface
{
    public function __construct(protected CartManager $cart) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $items = $this->cart->items($request)->map(fn($i) => [
            'id'         => $i->id,
            'product_id' => $i->product_id,
            'quantity'   => $i->quantity,
            'product'    => $i->product ? [
                'id'    => $i->product->id,
                'name'  => $i->product->name,
                'price' => (float) $i->product->price,
                'image' => $i->product->image,
                'type'  => $i->product->type,
                'stock' => $i->product->stock,
                'shipping_cost'  => (float) $i->product->shipping_cost,
                'is_open_source' => (bool) $i->product->is_open_source,
                'billing_cycle'  => $i->product->billing_cycle ?? 'one_time',
            ] : null,
        ]);
        $totals = $this->cart->totals($request);
        $scope = $this->cart->getScopeForSave($request);

        $response = new JsonResponse([
            'data'   => $items,
            'totals' => $totals,
        ]);

        if ($scope['session_key']) {
            $response = $response->withAddedHeader(
                'Set-Cookie',
                'marketplace_cart=' . $scope['session_key'] . '; Path=/; Max-Age=2592000; SameSite=Lax'
            );
        }

        return $response;
    }
}
