<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Book\BookLinker;
use Ramon\Marketplace\Service\PriceDropNotifier;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\TagSyncer;
use Ramon\Marketplace\Support\PackageName;

class UpdateProductController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
        protected BookLinker $bookLinker,
        protected PriceDropNotifier $priceDrops,
        protected TagSyncer $tagSyncer,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        $body = (array) $request->getParsedBody();
        foreach (['name', 'description', 'features'] as $f) {
            if (array_key_exists($f, $body)) $product->$f = $body[$f];
        }
        foreach (['price', 'shipping_cost'] as $f) {
            if (array_key_exists($f, $body)) $product->$f = (float) $body[$f];
        }
        if (array_key_exists('price_yearly', $body)) {
            $product->price_yearly = ($body['price_yearly'] === '' || $body['price_yearly'] === null)
                ? null
                : (float) $body['price_yearly'];
        }
        if (array_key_exists('extended_price', $body)) {
            $product->extended_price = ($body['extended_price'] === '' || $body['extended_price'] === null)
                ? null
                : max(0.0, (float) $body['extended_price']);
        }
        if (array_key_exists('sale_price', $body)) {
            $product->sale_price = ($body['sale_price'] === '' || $body['sale_price'] === null)
                ? null
                : max(0.0, (float) $body['sale_price']);
        }
        if (array_key_exists('sale_active', $body)) {
            $product->sale_active = filter_var($body['sale_active'], FILTER_VALIDATE_BOOLEAN);
        }
        foreach (['sale_starts_at', 'sale_ends_at'] as $saleDate) {
            if (array_key_exists($saleDate, $body)) {
                $product->$saleDate = Product::parseSaleDate($body[$saleDate]);
            }
        }
        if (array_key_exists('stripe_price_id_yearly', $body)) {
            $product->stripe_price_id_yearly = !empty($body['stripe_price_id_yearly'])
                ? trim((string) $body['stripe_price_id_yearly'])
                : null;
        }
        if (array_key_exists('stock', $body))       $product->stock = (int) $body['stock'];
        if (array_key_exists('category_id', $body)) {
            $catId = (int) $body['category_id'];
            if ($catId > 0 && \Ramon\Marketplace\Category::query()->whereKey($catId)->exists()) {
                $product->category_id = $catId;
            }
        }
        if (isset($body['type']) && in_array($body['type'], ['physical', 'digital', 'service', 'course'], true)) {
            $product->type = $body['type'];
        }
        if (array_key_exists('active', $body)) $product->active = (bool) $body['active'];
        if (array_key_exists('is_plan', $body)) $product->is_plan = filter_var($body['is_plan'], FILTER_VALIDATE_BOOLEAN);
        if (isset($body['visibility']) && in_array($body['visibility'], ['public', 'private', 'unlisted'], true)) {
            $product->visibility = $body['visibility'];
        }
        if (array_key_exists('is_open_source', $body)) $product->is_open_source = (bool) $body['is_open_source'];
        if (array_key_exists('featured', $body)) $product->featured = (bool) $body['featured'];
        if (array_key_exists('order_bump', $body)) $product->order_bump = (bool) $body['order_bump'];
        if (array_key_exists('is_saas', $body)) $product->is_saas = (bool) $body['is_saas'];
        if (array_key_exists('package_encrypt', $body)) {
            $product->package_encrypt = filter_var($body['package_encrypt'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('unique_per_buyer', $body)) $product->unique_per_buyer = (bool) $body['unique_per_buyer'];
        if (array_key_exists('manual_activation', $body)) {
            $product->manual_activation = filter_var($body['manual_activation'], FILTER_VALIDATE_BOOLEAN);
        }
        // Mesmo motivo do create: o valor termina num comando copiável.
        if (array_key_exists('package_name', $body)) {
            if (empty($body['package_name'])) {
                $product->package_name = null;
            } else {
                $packageName = PackageName::normalize($body['package_name']);
                if ($packageName === null) {
                    return new JsonResponse(['error' => 'invalid_package_name'], 422);
                }
                $product->package_name = $packageName;
            }
        }
        if (array_key_exists('course_id', $body)) {
            $product->course_id = !empty($body['course_id']) ? (int) $body['course_id'] : null;
        }
        // Vínculo com discussão do fórum: ao subir o produto, a discussão flutua.
        // Aceita só o id de uma discussão existente; vazio desfaz o vínculo (§64).
        if (array_key_exists('discussion_id', $body)) {
            $discId = (int) $body['discussion_id'];
            $product->discussion_id = ($discId > 0 && \Flarum\Discussion\Discussion::query()->whereKey($discId)->exists())
                ? $discId
                : null;
        }
        // Livro: produto digital ligado a um Book. Valida o SHAPE antes (§64).
        if ($product->type === 'digital' && isset($body['book']) && is_array($body['book']) && $body['book'] !== []) {
            $product->book_id = $this->bookLinker->sync(
                $product->book_id,
                trim((string) ($body['name'] ?? $product->name)),
                $body['book'],
            );
        } elseif (array_key_exists('type', $body) && $product->type !== 'digital') {
            // Trocou para um tipo não-digital: desfaz o vínculo com o livro.
            $product->book_id = null;
        }
        if (array_key_exists('github_repo', $body)) {
            $product->github_repo = !empty($body['github_repo']) ? trim((string) $body['github_repo']) : null;
        }
        if (array_key_exists('github_permission', $body)) {
            $product->github_permission = in_array($body['github_permission'], ['pull', 'push'], true) ? $body['github_permission'] : 'pull';
        }
        $oldBilling = $product->billing_cycle;
        $oldPrice   = (float) $product->price;
        $oldYearly  = $product->price_yearly !== null ? (float) $product->price_yearly : null;

        if (isset($body['billing_cycle']) && in_array($body['billing_cycle'], ['one_time', 'monthly', 'yearly'], true)) {
            $product->billing_cycle = $body['billing_cycle'];
        }
        if (array_key_exists('stripe_price_id', $body)) {
            $manual = !empty($body['stripe_price_id']) ? trim((string) $body['stripe_price_id']) : null;
            if ($manual !== $product->stripe_price_id) {
                $product->stripe_price_id = $manual;
            }
        }

        // Plano (tier): concede grupo(s) E/OU webhook externo (admin-controlled).
        if (array_key_exists('grants_group_id', $body)) {
            $product->grants_group_id = CreateProductController::sanitizeGroupId($body['grants_group_id']);
        }
        if (array_key_exists('plan_group_ids', $body)) {
            $product->plan_group_ids = CreateProductController::sanitizeGroupIds($body['plan_group_ids']);
        }
        if (array_key_exists('plan_webhook_url', $body)) {
            $product->plan_webhook_url = CreateProductController::sanitizeWebhookUrl($body['plan_webhook_url']);
        }
        if (array_key_exists('plan_webhook_secret', $body)) {
            $product->plan_webhook_secret = CreateProductController::sanitizeWebhookSecret($body['plan_webhook_secret']);
        }
        if (array_key_exists('plan_webhook_events', $body)) {
            $product->plan_webhook_events = CreateProductController::sanitizeWebhookEvents($body['plan_webhook_events']);
        }
        if (array_key_exists('plan_premium_bump', $body)) {
            $product->plan_premium_bump = filter_var($body['plan_premium_bump'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('plan_notify', $body)) {
            $product->plan_notify = filter_var($body['plan_notify'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('plan_notify_admin', $body)) {
            $product->plan_notify_admin = filter_var($body['plan_notify_admin'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('plan_email_subject', $body)) {
            $product->plan_email_subject = CreateProductController::sanitizePlanText($body['plan_email_subject'], 150);
        }
        if (array_key_exists('plan_email_body', $body)) {
            $product->plan_email_body = CreateProductController::sanitizePlanText($body['plan_email_body'], 5000);
        }
        if (array_key_exists('plan_expiry_reminder_days', $body)) {
            $product->plan_expiry_reminder_days = CreateProductController::sanitizeReminderDays($body['plan_expiry_reminder_days']);
        }
        if (array_key_exists('plan_welcome_discussion', $body)) {
            $product->plan_welcome_discussion = filter_var($body['plan_welcome_discussion'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('plan_welcome_title', $body)) {
            $product->plan_welcome_title = CreateProductController::sanitizePlanText($body['plan_welcome_title'], 200);
        }
        if (array_key_exists('plan_welcome_body', $body)) {
            $product->plan_welcome_body = CreateProductController::sanitizePlanText($body['plan_welcome_body'], 5000);
        }
        if (array_key_exists('plan_welcome_tag_id', $body)) {
            $product->plan_welcome_tag_id = CreateProductController::sanitizeWelcomeTagId($body['plan_welcome_tag_id']);
        }
        if (array_key_exists('plan_welcome_dm', $body)) {
            $product->plan_welcome_dm = CreateProductController::sanitizePlanText($body['plan_welcome_dm'], 5000);
        }
        if (array_key_exists('plan_grants_product_ids', $body)) {
            $product->plan_grants_product_ids = CreateProductController::sanitizeGrantProductIds($body['plan_grants_product_ids']);
        }
        if (array_key_exists('plan_grants_bundle_id', $body)) {
            $product->plan_grants_bundle_id = CreateProductController::sanitizeGrantBundleId($body['plan_grants_bundle_id']);
        }

        $product->save();

        if (array_key_exists('price', $body)) {
            $this->priceDrops->notifyIfDropped((int) $product->id, $oldPrice, (float) $product->price);
        }
        if (array_key_exists('tags', $body)) {
            $this->tagSyncer->syncFromString($product, (string) $body['tags']);
        }

        if ($product->isSubscription()) {
            $priceChanged   = (float) $product->price !== $oldPrice;
            $cycleChanged   = $product->billing_cycle !== $oldBilling;
            $missingPrice   = empty($product->stripe_price_id);
            $newYearly      = $product->price_yearly !== null ? (float) $product->price_yearly : null;
            $yearlyChanged  = $newYearly !== $oldYearly;
            $missingYearly  = $product->hasDualBilling() && empty($product->stripe_price_id_yearly);
            if ($missingPrice || $priceChanged || $cycleChanged || $yearlyChanged || $missingYearly) {
                try {
                    if ($this->stripe->syncStripePrice($product)) $product->save();
                } catch (\Throwable $e) {
                    $this->logger->warning('[marketplace] syncStripePrice (update) failed: '.$e->getMessage());
                }
            }
        }

        if (array_key_exists('version', $body) || array_key_exists('changelog', $body) || array_key_exists('download_limit', $body)) {
            $digital = DigitalProduct::firstOrNew(['product_id' => $product->id]);
            $touched = false;
            if (array_key_exists('version', $body)) {
                $new = trim((string) $body['version']);
                if ($digital->version !== ($new ?: null)) {
                    $digital->version = $new ?: null;
                    $digital->version_updated_at = Carbon::now();
                    $touched = true;
                }
            }
            if (array_key_exists('changelog', $body)) {
                $digital->changelog = (string) $body['changelog'] ?: null;
                $touched = true;
            }
            if (array_key_exists('download_limit', $body)) {
                $digital->download_limit = max(0, (int) $body['download_limit']);
                $touched = true;
            }
            if ($touched) {
                $digital->save();
            }
        }
        return new JsonResponse(['data' => ['id' => $product->id]]);
    }
}
