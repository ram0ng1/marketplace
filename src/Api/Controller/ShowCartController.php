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
            'id'             => $i->id,
            'product_id'     => $i->product_id,
            'bundle_id'      => $i->bundle_id,
            'quantity'       => $i->quantity,
            // Ciclo escolhido pelo cliente (mensal × anual). Null = produto
            // não tem dual-billing; o front cai no billing_cycle do produto.
            'selected_cycle' => $i->selected_cycle,
            'product'    => $i->product ? [
                'id'    => $i->product->id,
                'name'  => $i->product->name,
                // Preço efetivo desse line-item (já considera o ciclo escolhido).
                'price' => (float) $i->product->priceFor($i->selected_cycle),
                'image' => $i->product->image,
                'type'  => $i->product->type,
                'stock' => $i->product->stock,
                'shipping_cost'  => (float) $i->product->shipping_cost,
                'is_open_source' => (bool) $i->product->is_open_source,
                'billing_cycle'  => $i->product->billing_cycle ?? 'one_time',
                'has_dual_billing' => $i->product->hasDualBilling(),
                'price_yearly'   => $i->product->hasDualBilling() ? (float) $i->product->price_yearly : null,
                'unique_per_buyer' => (bool) $i->product->unique_per_buyer,
                'pool_available'   => $i->product->isUniquePerBuyer() ? $i->product->availableAssetsCount() : null,
            ] : null,
            'bundle'     => $i->bundle ? [
                'id'    => $i->bundle->id,
                'name'  => $i->bundle->name,
                'slug'  => $i->bundle->slug,
                'image' => $i->bundle->image,
                'price' => (float) $i->bundle->price,
                'products' => $i->bundle->products->map(fn ($p) => [
                    'id'           => $p->id,
                    'name'         => $p->name,
                    'image'        => $p->image,
                    'package_name' => $p->package_name,
                    'type'         => $p->type,
                    'quantity'     => (int) $p->pivot->quantity,
                ])->values(),
            ] : null,
        ]);
        $totals = $this->cart->totals($request);
        $scope = $this->cart->getScopeForSave($request);

        $response = new JsonResponse([
            'data'   => $items,
            'totals' => $totals,
        ]);

        if ($scope['session_key']) {
            // HttpOnly + Secure (quando HTTPS) — mesmo padrão de
            // AddCartItemController. Ver F-009 do audit.
            $secure = $request->getUri()->getScheme() === 'https' ? '; Secure' : '';
            $response = $response->withAddedHeader(
                'Set-Cookie',
                'marketplace_cart=' . $scope['session_key']
                . '; Path=/; Max-Age=2592000; SameSite=Lax; HttpOnly' . $secure
            );
        }

        return $response;
    }
}
