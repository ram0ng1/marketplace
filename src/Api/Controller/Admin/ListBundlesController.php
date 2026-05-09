<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Bundle;

class ListBundlesController extends AbstractAdminController
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');

        $rows = Bundle::with('products')->orderByDesc('id')->get()
            ->map(function (Bundle $b) use ($physicalEnabled, $digitalEnabled, $poolEnabled, $composerEnabled) {
                // Mesma regra do ListBundlesController público (forum):
                // bundle some da loja se contém produto de tipo desabilitado
                // OU se algum produto está inativo. Aqui calculamos pra
                // mostrar warning visual no admin sem o admin precisar
                // descobrir sozinho por que o bundle não aparece.
                $hiddenReasons = [];
                if (! (bool) $b->active) $hiddenReasons[] = 'bundle_inactive';
                foreach ($b->products as $p) {
                    if (! (bool) $p->active) {
                        $hiddenReasons[] = 'product_inactive:' . $p->name;
                        continue;
                    }
                    if ($p->type === 'physical' && ! $physicalEnabled) {
                        $hiddenReasons[] = 'physical_disabled:' . $p->name;
                    } elseif ($p->type === 'digital') {
                        $isPool = (bool) $p->unique_per_buyer;
                        $isComposer = ! $isPool && ! empty($p->package_name);
                        if ($isPool && ! $poolEnabled) $hiddenReasons[] = 'pool_disabled:' . $p->name;
                        if ($isComposer && ! $composerEnabled) $hiddenReasons[] = 'composer_disabled:' . $p->name;
                        if (! $isPool && ! $isComposer && ! $digitalEnabled) $hiddenReasons[] = 'digital_disabled:' . $p->name;
                    }
                }

                return [
                    'id'          => $b->id,
                    'name'        => $b->name,
                    'slug'        => $b->slug,
                    'description' => $b->description,
                    'image'       => $b->image,
                    'price'       => (float) $b->price,
                    'active'      => (bool) $b->active,
                    'sort_order'  => (int) $b->sort_order,
                    'created_at'  => $b->created_at?->toIso8601String(),
                    'products'    => $b->products->map(fn ($p) => [
                        'id'           => $p->id,
                        'name'         => $p->name,
                        'price'        => (float) $p->price,
                        'type'         => $p->type,
                        'package_name' => $p->package_name,
                        'quantity'     => (int) $p->pivot->quantity,
                        'active'       => (bool) $p->active,
                    ])->values(),
                    'products_total' => (float) $b->products->sum(fn ($p) => $p->price * $p->pivot->quantity),
                    'hidden_in_shop' => count($hiddenReasons) > 0,
                    'hidden_reasons' => array_values(array_unique($hiddenReasons)),
                ];
            });

        return new JsonResponse(['data' => $rows]);
    }
}
