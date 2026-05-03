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
use Ramon\Marketplace\Service\StripeCheckout;

class UpdateProductController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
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
        if (array_key_exists('stripe_price_id_yearly', $body)) {
            $product->stripe_price_id_yearly = !empty($body['stripe_price_id_yearly'])
                ? trim((string) $body['stripe_price_id_yearly'])
                : null;
        }
        if (array_key_exists('stock', $body))       $product->stock = (int) $body['stock'];
        if (array_key_exists('category_id', $body)) $product->category_id = (int) $body['category_id'];
        if (isset($body['type']) && in_array($body['type'], ['physical', 'digital', 'service'], true)) {
            $product->type = $body['type'];
        }
        if (array_key_exists('active', $body)) $product->active = (bool) $body['active'];
        if (isset($body['visibility']) && in_array($body['visibility'], ['public', 'private', 'unlisted'], true)) {
            $product->visibility = $body['visibility'];
        }
        if (array_key_exists('is_open_source', $body)) $product->is_open_source = (bool) $body['is_open_source'];
        if (array_key_exists('is_saas', $body)) $product->is_saas = (bool) $body['is_saas'];
        if (array_key_exists('unique_per_buyer', $body)) $product->unique_per_buyer = (bool) $body['unique_per_buyer'];
        if (array_key_exists('manual_activation', $body)) {
            $product->manual_activation = filter_var($body['manual_activation'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('package_name', $body)) {
            $product->package_name = !empty($body['package_name']) ? trim((string) $body['package_name']) : null;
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

        $product->save();

        // Se virou assinatura (ou mudou de ciclo/preço) e não há Price manual
        // recente, ressincroniza com o Stripe (cria Product/Price novos).
        // Dual-billing (`price_yearly` preenchido) também triggera — assim
        // o Stripe Price ID anual é criado automaticamente quando admin
        // marca "Permitir cliente escolher mensal × anual".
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

        // Atualiza version/changelog se vier no payload (mesmo sem re-upload)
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
            // Sempre persiste se houve mudança. Com file_path nullable, dá pra
            // armazenar apenas metadados (version/changelog) antes do upload.
            if ($touched) {
                $digital->save();
            }
        }
        return new JsonResponse(['data' => ['id' => $product->id]]);
    }
}
