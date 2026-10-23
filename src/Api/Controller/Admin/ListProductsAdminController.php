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

        // Promoções cuja janela terminou: desliga o toggle antes de listar, para
        // o admin ver o estado real mesmo sem o comando agendado ter rodado.
        Product::deactivateExpiredSales();

        $query = Product::with('category', 'digital', 'seller', 'linkedBook', 'tags')
            ->withCount([
                'digitalAssets as pool_total',
                'digitalAssets as pool_available' => fn ($q) => $q->whereNull('claimed_by_order_item_id'),
            ]);

        if (!empty($q['search'])) {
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
        if (!empty($q['pool'])) {
            $query->where('unique_per_buyer', true);
        }

        $limit  = min(500, max(1, (int) ($q['limit']  ?? 500)));
        $offset = max(0, (int) ($q['offset'] ?? 0));

        /** @var \Illuminate\Support\Collection<int, Product> $products */
        $products = $query->orderByDesc('created_at')->offset($offset)->limit($limit)->get();
        $rows = array_map(fn (Product $p) => $this->serializeRow($p), $products->all());

        return new JsonResponse(['data' => $rows]);
    }

    /**
     * Serializa uma linha da lista admin. O modal de edição é populado por esta
     * linha (não por um GET individual), então todo campo editável do produto
     * precisa estar aqui — senão o form cai no default e sobrescreve o valor
     * salvo ao salvar (ex.: `package_encrypt`).
     *
     * @return array<string, mixed>
     */
    protected function serializeRow(Product $p): array
    {
        return [
            'id'            => $p->id,
            'name'          => $p->name,
            'slug'          => $p->slug,
            'price'         => (float) $p->price,
            'extended_price' => $p->extended_price !== null ? (float) $p->extended_price : null,
            'sale_price'    => $p->sale_price !== null ? (float) $p->sale_price : null,
            'sale_active'   => (bool) $p->sale_active,
            'sale_status'   => $p->saleStatus(),
            'sale_starts_at' => $p->sale_starts_at?->toIso8601String(),
            'sale_ends_at'  => $p->sale_ends_at?->toIso8601String(),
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
            'seller_id'      => $p->seller_id !== null ? (int) $p->seller_id : null,
            'seller_name'    => $p->seller?->store_name,
            'seller_slug'    => $p->seller?->store_slug,
            'is_open_source'  => (bool) $p->is_open_source,
            'featured'        => (bool) $p->featured,
            'tags_text'       => $p->tags->pluck('name')->implode(', '),
            'is_saas'         => (bool) $p->is_saas,
            'unique_per_buyer'=> (bool) $p->unique_per_buyer,
            'manual_activation' => (bool) $p->manual_activation,
            'pool_available'  => (bool) $p->unique_per_buyer ? (int) ($p->pool_available ?? 0) : null,
            'pool_total'      => (bool) $p->unique_per_buyer ? (int) ($p->pool_total ?? 0) : null,
            'screenshots'     => is_array($p->screenshots) ? $p->screenshots : [],
            'price_yearly'    => $p->price_yearly !== null ? (float) $p->price_yearly : null,
            'stripe_price_id_yearly' => $p->stripe_price_id_yearly,
            'package_name'    => $p->package_name,
            'package_encrypt' => $p->shouldEncryptPackage(),
            'github_repo'     => $p->github_repo,
            'course_id'       => $p->course_id,
            'book_id'         => $p->book_id !== null ? (int) $p->book_id : null,
            'book'            => $p->linkedBook !== null ? [
                'authors'  => $p->linkedBook->authors,
                'format'   => $p->linkedBook->format,
                'language' => $p->linkedBook->language,
            ] : null,
            'billing_cycle'   => $p->billing_cycle,
            'grants_group_id' => $p->getAttribute('grants_group_id') !== null ? (int) $p->getAttribute('grants_group_id') : null,
            'plan_webhook_url'=> $p->getAttribute('plan_webhook_url'),
            'stripe_price_id' => $p->stripe_price_id,
            'has_file'        => (bool) $p->digital,
            'file_path'      => $p->digital?->file_path,
            'original_filename' => $p->digital?->original_filename,
            'download_limit' => $p->digital?->download_limit ?? 0,
            'version'        => $p->digital?->version,
            'changelog'      => $p->digital?->changelog,
            'version_updated_at' => $p->digital?->version_updated_at?->toIso8601String(),
        ];
    }
}
