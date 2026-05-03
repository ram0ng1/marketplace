<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;

/**
 * GET /api/marketplace/oembed?url=https://forum.com/extension/vendor/pkg
 *
 * Retorna metadados de um produto do marketplace pra renderizar como
 * card embedded em posts. Aceita qualquer um dos 3 formatos de URL:
 *   /extension/{vendor}/{name}
 *   /item/{slug}
 *   /product/{id}
 *
 * Response (JSON):
 *   {
 *     "found": true,
 *     "id": 42,
 *     "name": "...",
 *     "description": "...",      // primeiros 180 chars
 *     "image_url": "...",
 *     "price": 99.90,
 *     "billing_cycle": "monthly", // ou "one_time"
 *     "type": "digital|physical|service",
 *     "is_open_source": false,
 *     "url": "..."                // canônica
 *   }
 *
 * Sem auth — endpoint público (mesmo padrão do ShowProductController
 * sem dados sensíveis). Retorna { found: false } sem 404 pra que o
 * frontend trate graciosamente links que NÃO são produtos.
 */
class OembedController implements RequestHandlerInterface
{
    public function __construct(
        protected Config $config,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        // Toggle admin: se desativado, retorna 200 com found:false sem
        // tocar no banco. Frontend ignora links graciosamente.
        if (! (bool) $this->settings->get('marketplace.embed_enabled', '1')) {
            return new JsonResponse(['found' => false, 'reason' => 'disabled']);
        }

        $url = (string) ($request->getQueryParams()['url'] ?? '');
        if ($url === '' || strlen($url) > 2048) {
            return new JsonResponse(['found' => false, 'reason' => 'bad_url']);
        }

        // Valida que a URL pertence ao MESMO domínio do fórum — evita o
        // endpoint virar oembed externo aberto (SSRF surface).
        $forumBase = rtrim((string) $this->config->url(), '/');
        $parsedForum = parse_url($forumBase);
        $parsedUrl   = @parse_url($url);
        if (! is_array($parsedUrl) || empty($parsedUrl['host'])
            || ! is_array($parsedForum) || empty($parsedForum['host'])
            || strtolower($parsedUrl['host']) !== strtolower($parsedForum['host'])) {
            return new JsonResponse(['found' => false, 'reason' => 'foreign_url']);
        }

        $path = $parsedUrl['path'] ?? '';
        $product = $this->resolveProduct($path);

        if (! $product) {
            return new JsonResponse(['found' => false, 'reason' => 'not_found']);
        }

        // Apenas produtos ativos são embedáveis.
        if (! $product->active) {
            return new JsonResponse(['found' => false, 'reason' => 'inactive']);
        }

        // Privados nunca embeddable: vazaria preview público (image/description)
        // de produto que é por design oculto. Mesmo se o actor tivesse acesso,
        // post embed renderiza pra qualquer leitor da thread, não só pra ele.
        if ($product->isPrivate()) {
            return new JsonResponse(['found' => false, 'reason' => 'not_found']);
        }

        // Respeita os toggles de tipo: se admin desligou composer/digital/etc,
        // o card embed também some (consistente com loja, ShowProduct, cart).
        if (! $this->isProductPubliclyEnabled($product)) {
            return new JsonResponse(['found' => false, 'reason' => 'type_disabled']);
        }

        $descriptionFull = strip_tags((string) ($product->description ?? ''));
        // Versão curta (card) — truncada. Modal usa a versão completa.
        $description = $descriptionFull;
        if (mb_strlen($description) > 180) {
            $description = mb_substr($description, 0, 180) . '…';
        }
        if (mb_strlen($descriptionFull) > 1200) {
            $descriptionFull = mb_substr($descriptionFull, 0, 1200) . '…';
        }

        $imageUrl = null;
        if ($product->image) {
            $imageUrl = $forumBase . '/assets/marketplace/' . $product->image;
        }

        // URL canônica: prefere package_name → slug → id
        $canonical = $forumBase;
        if ($product->package_name && str_contains($product->package_name, '/')) {
            [$v, $n] = explode('/', $product->package_name, 2);
            $canonical .= '/extension/' . $v . '/' . $n;
        } elseif ($product->slug) {
            $canonical .= '/item/' . $product->slug;
        } else {
            $canonical .= '/product/' . $product->id;
        }

        return new JsonResponse([
            'found'          => true,
            'id'             => $product->id,
            'name'           => $product->name,
            'description'    => $description,
            'description_full' => $descriptionFull,
            'image_url'      => $imageUrl,
            'price'          => (float) $product->price,
            'price_yearly'   => $product->price_yearly !== null ? (float) $product->price_yearly : null,
            'billing_cycle'  => $product->billing_cycle ?? 'one_time',
            // Cliente escolhe mensal/anual no checkout (afeta como o preço é
            // exibido — mostramos os dois lado a lado em vez de um só).
            'dual_billing'   => $product->hasDualBilling(),
            'type'           => $product->type,
            // Pool é subtipo de digital (unique_per_buyer=true). Frontend
            // diferencia visualmente: ticket vs box/composer.
            'is_pool'        => $product->type === 'digital' && (bool) $product->unique_per_buyer,
            'is_composer'    => $product->type === 'digital' && ! empty($product->package_name),
            'package_name'   => $product->package_name,
            'is_open_source' => (bool) $product->is_open_source,
            'category'       => $product->category?->name,
            'rating'         => round($product->averageRating(), 2),
            'reviews_count'  => $product->reviews()->where('approved', true)->count(),
            'url'            => $canonical,
        ], 200, [
            // Cache no edge: produto não muda toda hora; 5min é suficiente.
            'Cache-Control' => 'public, max-age=300',
        ]);
    }

    /**
     * Verifica se o tipo do produto está habilitado pra exibição pública.
     * Espelha as regras de ListProductsController/ShowProductController:
     * cada subtipo digital (composer/pool/regular) tem seu próprio toggle.
     */
    protected function isProductPubliclyEnabled(Product $product): bool
    {
        if ($product->type === 'service') return true;

        if ($product->type === 'physical') {
            return (bool) $this->settings->get('marketplace.physical_enabled', '1');
        }

        if ($product->type === 'digital') {
            $isPool     = (bool) $product->unique_per_buyer;
            $isComposer = ! $isPool && ! empty($product->package_name);

            if ($isPool) return (bool) $this->settings->get('marketplace.pool_enabled', '1');
            if ($isComposer) return (bool) $this->settings->get('marketplace.composer_enabled', '1');
            return (bool) $this->settings->get('marketplace.digital_enabled', '1');
        }

        return true;
    }

    /**
     * Tenta resolver o produto a partir do PATH da URL. Cobre os 3
     * formatos de roteamento do marketplace.
     */
    protected function resolveProduct(string $path): ?Product
    {
        $path = '/' . ltrim($path, '/');

        // /extension/{vendor}/{name}
        if (preg_match('#^/extension/([a-z][a-z0-9_.-]*)/([a-z][a-z0-9_.-]*)/?$#i', $path, $m)) {
            $package = strtolower($m[1] . '/' . $m[2]);
            return Product::with('category', 'reviews')
                ->where('package_name', $package)
                ->first();
        }

        // /item/{slug}
        if (preg_match('#^/item/([a-z0-9-]+)/?$#i', $path, $m)) {
            return Product::with('category', 'reviews')
                ->where('slug', $m[1])
                ->first();
        }

        // /product/{id}
        if (preg_match('#^/product/(\d+)/?$#', $path, $m)) {
            return Product::with('category', 'reviews')
                ->find((int) $m[1]);
        }

        return null;
    }
}
