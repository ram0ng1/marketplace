<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\StripeCheckout;

class CreateProductController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $body = (array) $request->getParsedBody();

        $name = trim((string) ($body['name'] ?? ''));
        if ($name === '') {
            return new JsonResponse(['error' => 'name_required'], 422);
        }
        $slug = Str::slug($body['slug'] ?? $name);
        if (Product::where('slug', $slug)->exists()) {
            $slug .= '-' . substr(bin2hex(random_bytes(2)), 0, 4);
        }

        $type          = (string) ($body['type'] ?? 'physical');
        $visibility    = (string) ($body['visibility'] ?? 'public');
        $billingCycle  = (string) ($body['billing_cycle'] ?? 'one_time');

        $categoryId = (int) ($body['category_id'] ?? 0);
        if ($categoryId <= 0 || ! Category::query()->whereKey($categoryId)->exists()) {
            $categoryId = (int) (Category::query()->min('id') ?? 0);
        }
        if ($categoryId <= 0) {
            return new JsonResponse(['error' => 'category_required'], 422);
        }

        $product = Product::create([
            'category_id'   => $categoryId,
            'name'          => $name,
            'slug'          => $slug,
            'price'         => (float) ($body['price'] ?? 0),
            'price_yearly'  => isset($body['price_yearly']) && $body['price_yearly'] !== '' && $body['price_yearly'] !== null
                ? (float) $body['price_yearly']
                : null,
            'shipping_cost' => (float) ($body['shipping_cost'] ?? 0),
            'stock'         => (int) ($body['stock'] ?? 0),
            'type'          => in_array($type, ['physical', 'digital', 'service', 'course'], true) ? $type : 'physical',
            'description'   => $body['description'] ?? null,
            'features'      => $body['features'] ?? null,
            'active'         => (bool) ($body['active'] ?? true),
            'visibility'     => in_array($visibility, ['public', 'private', 'unlisted'], true) ? $visibility : 'public',
            'is_open_source'  => (bool) ($body['is_open_source'] ?? false),
            'is_saas'         => (bool) ($body['is_saas'] ?? false),
            'unique_per_buyer'=> (bool) ($body['unique_per_buyer'] ?? false),
            'manual_activation' => filter_var($body['manual_activation'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'package_name'    => !empty($body['package_name']) ? trim((string) $body['package_name']) : null,
            'course_id'       => !empty($body['course_id']) ? (int) $body['course_id'] : null,
            'github_repo'     => !empty($body['github_repo']) ? trim((string) $body['github_repo']) : null,
            'billing_cycle'   => in_array($billingCycle, ['one_time', 'monthly', 'yearly'], true) ? $billingCycle : 'one_time',
            'stripe_price_id' => !empty($body['stripe_price_id']) ? trim((string) $body['stripe_price_id']) : null,
            'stripe_price_id_yearly' => !empty($body['stripe_price_id_yearly']) ? trim((string) $body['stripe_price_id_yearly']) : null,
        ]);

        if ($product->isSubscription() && ! $product->stripe_price_id) {
            try {
                if ($this->stripe->syncStripePrice($product)) $product->save();
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] syncStripePrice (create) failed: '.$e->getMessage());
            }
        }

        return new JsonResponse(['data' => [
            'id'                => $product->id,
            'stripe_price_id'   => $product->stripe_price_id,
            'stripe_product_id' => $product->stripe_product_id,
        ]], 201);
    }
}
