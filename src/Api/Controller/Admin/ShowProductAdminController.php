<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;

/**
 * Show endpoint admin single-row simétrico ao listing. Antes desta rota
 * `GET /admin/products/{id}` retornava 405 (PATCH/DELETE existiam mas GET
 * não), forçando integrações a buscar o index inteiro e filtrar em
 * memória. Reusa o mesmo shape do `ListProductsAdminController` para
 * que a UI possa abrir o detalhe sem montar payload separado.
 */
class ShowProductAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::with('category', 'digital', 'linkedBook')
            ->withCount([
                'digitalAssets as pool_total',
                'digitalAssets as pool_available' => fn ($q) => $q->whereNull('claimed_by_order_item_id'),
            ])
            ->find($id);
        if (! $product) {
            throw new RouteNotFoundException();
        }

        return new JsonResponse(['data' => [
            'id'                => $product->id,
            'name'              => $product->name,
            'slug'              => $product->slug,
            'price'             => (float) $product->price,
            'price_yearly'      => $product->price_yearly !== null ? (float) $product->price_yearly : null,
            'shipping_cost'     => (float) $product->shipping_cost,
            'stock'             => $product->stock,
            'type'              => $product->type,
            'image'             => $product->image,
            'active'            => (bool) $product->active,
            'visibility'        => $product->visibility ?? 'public',
            'description'       => $product->description,
            'features'          => $product->features,
            'category_id'       => $product->category_id,
            'category_name'     => $product->category?->name,
            'is_open_source'    => (bool) $product->is_open_source,
            'featured'          => (bool) $product->featured,
            'order_bump'        => (bool) $product->order_bump,
            'is_saas'           => (bool) $product->is_saas,
            'unique_per_buyer'  => (bool) $product->unique_per_buyer,
            'manual_activation' => (bool) $product->manual_activation,
            'package_name'      => $product->package_name,
            'package_encrypt'   => $product->shouldEncryptPackage(),
            'discussion_id'     => $product->discussion_id !== null ? (int) $product->discussion_id : null,
            'book_id'           => $product->book_id !== null ? (int) $product->book_id : null,
            'book'              => $product->linkedBook !== null ? [
                'authors'  => $product->linkedBook->authors,
                'format'   => $product->linkedBook->format,
                'language' => $product->linkedBook->language,
            ] : null,
            'billing_cycle'     => $product->billing_cycle,
            'stripe_price_id'   => $product->stripe_price_id,
            'stripe_price_id_yearly' => $product->stripe_price_id_yearly,
            'stripe_product_id' => $product->stripe_product_id,
            'grants_group_id'   => $product->getAttribute('grants_group_id') !== null ? (int) $product->getAttribute('grants_group_id') : null,
            'plan_group_ids'    => is_array($product->getAttribute('plan_group_ids'))
                ? array_values(array_filter(array_map('intval', $product->getAttribute('plan_group_ids')), fn (int $id) => $id > 0))
                : [],
            'plan_webhook_url'  => $product->getAttribute('plan_webhook_url'),
            'plan_webhook_secret' => $product->getAttribute('plan_webhook_secret'),
            'plan_webhook_events' => is_array($product->getAttribute('plan_webhook_events')) ? array_values($product->getAttribute('plan_webhook_events')) : [],
            'plan_premium_bump' => (bool) $product->getAttribute('plan_premium_bump'),
            'plan_notify'       => (bool) $product->getAttribute('plan_notify'),
            'plan_notify_admin' => (bool) $product->getAttribute('plan_notify_admin'),
            'plan_email_subject'=> $product->getAttribute('plan_email_subject'),
            'plan_email_body'   => $product->getAttribute('plan_email_body'),
            'plan_expiry_reminder_days' => $product->getAttribute('plan_expiry_reminder_days') !== null ? (int) $product->getAttribute('plan_expiry_reminder_days') : null,
            'plan_welcome_discussion'   => (bool) $product->getAttribute('plan_welcome_discussion'),
            'plan_welcome_title'=> $product->getAttribute('plan_welcome_title'),
            'plan_welcome_body' => $product->getAttribute('plan_welcome_body'),
            'plan_welcome_tag_id'=> $product->getAttribute('plan_welcome_tag_id') !== null ? (int) $product->getAttribute('plan_welcome_tag_id') : null,
            'plan_welcome_dm'   => $product->getAttribute('plan_welcome_dm'),
            'plan_grants_product_ids' => is_array($product->getAttribute('plan_grants_product_ids'))
                ? array_values(array_filter(array_map('intval', $product->getAttribute('plan_grants_product_ids')), fn (int $id) => $id > 0))
                : [],
            'plan_grants_bundle_id'   => $product->getAttribute('plan_grants_bundle_id') !== null ? (int) $product->getAttribute('plan_grants_bundle_id') : null,
            'pool_available'    => (bool) $product->unique_per_buyer ? (int) ($product->pool_available ?? 0) : null,
            'pool_total'        => (bool) $product->unique_per_buyer ? (int) ($product->pool_total ?? 0) : null,
            'screenshots'       => is_array($product->screenshots) ? $product->screenshots : [],
        ]]);
    }
}
