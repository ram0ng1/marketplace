<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;

class ListProductsAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        // withCount substitui as duas queries por-row (`availableAssetsCount`
        // e `digitalAssets()->count()`) — antes era 2 × N queries no listagem,
        // agora vem como duas colunas adicionais no SELECT.
        $query = Product::with('category', 'digital')
            ->withCount([
                'digitalAssets as pool_total',
                'digitalAssets as pool_available' => fn ($q) => $q->whereNull('claimed_by_order_item_id'),
            ]);

        if (!empty($q['search'])) {
            // Escape de %, _, \ — sem isso `?search=%` casa tudo.
            $needle = str_replace(['\\','%','_'], ['\\\\','\\%','\\_'], (string) $q['search']);
            $s = '%' . $needle . '%';
            $query->where(fn($w) => $w
                ->where('name', 'like', $s)
                ->orWhere('slug', 'like', $s)
                ->orWhere('package_name', 'like', $s));
        }
        if (isset($q['type']) && in_array($q['type'], ['physical', 'digital', 'service'], true)) {
            $query->where('type', $q['type']);
        }
        // Filtro pool: só produtos unique_per_buyer (página de controle de estoque).
        if (!empty($q['pool'])) {
            $query->where('unique_per_buyer', true);
        }

        $limit  = min(500, max(1, (int) ($q['limit']  ?? 500)));
        $offset = max(0, (int) ($q['offset'] ?? 0));

        $rows = $query->orderByDesc('created_at')->offset($offset)->limit($limit)->get()->map(fn(Product $p) => [
            'id'            => $p->id,
            'name'          => $p->name,
            'slug'          => $p->slug,
            'price'         => (float) $p->price,
            'shipping_cost' => (float) $p->shipping_cost,
            'stock'         => $p->stock,
            'type'          => $p->type,
            'image'         => $p->image,
            'active'        => $p->active,
            'visibility'    => $p->visibility ?? 'public',
            'description'   => $p->description,
            'features'      => $p->features,
            'category_id'    => $p->category_id,
            'category_name'  => $p->category?->name,
            'is_open_source'  => (bool) $p->is_open_source,
            'is_saas'         => (bool) $p->is_saas,
            'unique_per_buyer'=> (bool) $p->unique_per_buyer,
            'manual_activation' => (bool) $p->manual_activation,
            // pool_total/pool_available vêm de withCount (sem N+1).
            'pool_available'  => (bool) $p->unique_per_buyer ? (int) ($p->pool_available ?? 0) : null,
            'pool_total'      => (bool) $p->unique_per_buyer ? (int) ($p->pool_total ?? 0) : null,
            // Galeria de screenshots — sem isso, abrir o modal de edição
            // mostrava lista vazia e admin não conseguia editar/apagar.
            'screenshots'     => is_array($p->screenshots) ? $p->screenshots : [],
            'price_yearly'    => $p->price_yearly !== null ? (float) $p->price_yearly : null,
            'stripe_price_id_yearly' => $p->stripe_price_id_yearly,
            'package_name'    => $p->package_name,
            'billing_cycle'   => $p->billing_cycle,
            'stripe_price_id' => $p->stripe_price_id,
            'has_file'        => (bool) $p->digital,
            'file_path'      => $p->digital?->file_path,
            'original_filename' => $p->digital?->original_filename,
            'download_limit' => $p->digital?->download_limit ?? 0,
            'version'        => $p->digital?->version,
            'changelog'      => $p->digital?->changelog,
            'version_updated_at' => $p->digital?->version_updated_at?->toIso8601String(),
        ]);

        return new JsonResponse(['data' => $rows]);
    }
}
