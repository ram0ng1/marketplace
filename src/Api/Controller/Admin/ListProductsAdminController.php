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
        $query = Product::with('category', 'digital');

        if (!empty($q['search'])) {
            $s = '%' . $q['search'] . '%';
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

        $rows = $query->orderByDesc('created_at')->limit(500)->get()->map(fn(Product $p) => [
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
            'pool_available'  => (bool) $p->unique_per_buyer ? $p->availableAssetsCount() : null,
            'pool_total'      => (bool) $p->unique_per_buyer ? $p->digitalAssets()->count() : null,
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
