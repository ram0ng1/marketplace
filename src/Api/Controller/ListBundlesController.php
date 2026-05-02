<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Bundle;

/**
 * Lista pública de bundles ativos. Usada para renderizar cards na loja
 * (DiscoverView/ShopPage) ao lado dos produtos individuais.
 */
class ListBundlesController implements RequestHandlerInterface
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');

        $rows = Bundle::with('products')
            ->where('active', true)
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get()
            // Bundle some da loja se contém QUALQUER produto de tipo
            // desabilitado — não faz sentido oferecer pacote que o
            // cliente não consegue comprar (1 item bloqueia o checkout
            // inteiro). Avalia físico, digital regular, composer E pool.
            ->reject(function (Bundle $b) use ($physicalEnabled, $digitalEnabled, $poolEnabled, $composerEnabled) {
                foreach ($b->products as $p) {
                    if ($p->type === 'physical' && ! $physicalEnabled) return true;
                    if ($p->type === 'digital') {
                        $isPool = (bool) $p->unique_per_buyer;
                        $isComposer = ! $isPool && ! empty($p->package_name);
                        if ($isPool && ! $poolEnabled) return true;
                        if ($isComposer && ! $composerEnabled) return true;
                        if (! $isPool && ! $isComposer && ! $digitalEnabled) return true;
                    }
                }
                return false;
            })
            ->map(fn (Bundle $b) => [
                'id'           => $b->id,
                'name'         => $b->name,
                'slug'         => $b->slug,
                'description'  => $b->description,
                'image'        => $b->image,
                'price'        => (float) $b->price,
                'products_total' => (float) $b->products->sum(fn ($p) => $p->price * $p->pivot->quantity),
                'products'     => $b->products->map(fn ($p) => [
                    'id'           => $p->id,
                    'name'         => $p->name,
                    'slug'         => $p->slug,
                    'package_name' => $p->package_name,
                    'type'         => $p->type,
                    'image'        => $p->image,
                    'price'        => (float) $p->price,
                    'quantity'     => (int) $p->pivot->quantity,
                ])->values(),
            ])->values();

        return new JsonResponse(['data' => $rows]);
    }
}
