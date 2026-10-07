<?php

namespace Ramon\Marketplace\Frontend;

use Flarum\Frontend\Document;
use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Container\Container;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Api\Controller as C;
use Ramon\Marketplace\Http\FeatureGateMiddleware;
use Ramon\Marketplace\Http\SellersGateMiddleware;
use Ramon\Marketplace\Service\Image\ProductImageVariants;

/**
 * Embute o CONTEÚDO REAL de cada página do marketplace no payload do boot
 * (app.data.marketplacePreload) — a lista de pedidos, a grade da loja, o
 * produto, os planos: o mesmo JSON que o front buscaria via XHR logo depois
 * de montar. Com isso a página pinta os dados no 1º paint, sem skeleton e
 * sem o round-trip extra (que custa um boot inteiro do Flarum por request).
 *
 * Como funciona:
 * - Casa pelo NOME da rota do frontend (`routeName`, posto pelo ResolveRoute),
 *   não pelo path — imune ao shop_path configurável e a barra no fim da URL.
 * - Reusa os MESMOS controllers da API, com o request do fórum (ator já
 *   autenticado pelo middleware de sessão) → mesma autorização, mesmo shape,
 *   zero drift entre o preload e o fetch de fallback.
 * - Params de rota do frontend (`{slug}`, `{id}`, `{vendor}/{name}`) já chegam
 *   mesclados na query string pelo RouteHandlerFactory, então os controllers
 *   de detalhe funcionam sem tradução. Para as listagens passamos os params
 *   explicitamente (limite/ordem) espelhando o que o componente pede.
 *
 * Contrato com o front (js/src/common/utils/preload.ts):
 * - `takePreload(key)` consome UMA vez (apaga do app.data). Revisitar a página
 *   na mesma sessão SPA volta a buscar da API — o preload é sempre tão fresco
 *   quanto o HTML que o entregou, nunca cache velho.
 *
 * Garantias:
 * - Best-effort: qualquer falha de um item cai fora em silêncio e a página usa
 *   o load assíncrono de sempre. Um preload nunca quebra o HTML.
 * - Nada de dado de usuário para visitante: specs `guest: false` são puladas
 *   quando o ator é guest (o controller lançaria 401 de qualquer forma).
 * - O Flarum já responde `Vary: Cookie`, então HTML com dado de sessão não é
 *   servido a outro usuário por cache intermediário.
 */
class PreloadPageData
{
    /** Chave do payload → app.data.marketplacePreload no front. */
    public const PAYLOAD_KEY = 'marketplacePreload';

    /** Itens da grade da loja no 1º fetch do DiscoverView (perPage). */
    private const SHOP_PER_PAGE = 24;

    protected ?SellersGateMiddleware $sellersGate = null;

    protected ?FeatureGateMiddleware $featureGate = null;

    public function __construct(
        protected Container $container,
    ) {}

    public function __invoke(Document $document, ServerRequestInterface $request): void
    {
        $routeName = $request->getAttribute('routeName');
        if (! is_string($routeName) || ! str_starts_with($routeName, 'marketplace.')) {
            return;
        }

        $isGuest = RequestUtil::getActor($request)->isGuest();
        $out = [];

        // Carrinho: o dropdown do header carrega o cart no boot de QUALQUER
        // página. Embutir nas rotas do marketplace (onde ele é usado de fato,
        // inclusive no checkout) mata esse request sem cobrar uma query das
        // páginas do fórum.
        $specs = ['cart' => [C\ShowCartController::class, [], true, '/marketplace/cart']] + $this->specsFor($routeName);

        foreach ($specs as $key => [$controller, $params, $guestAllowed, $apiPath]) {
            if ($isGuest && ! $guestAllowed) {
                continue;
            }

            // Kill-switches: rodar o controller direto pula os middlewares de
            // API (que casam pelo path de /api/...), então o gate e consultado
            // aqui com o path que a chamada teria. Sem isso o preload serviria
            // dados de uma superficie que o operador desligou.
            if ($this->gated($apiPath)) {
                continue;
            }

            $payload = $this->invoke($controller, $request, $params);
            if ($payload !== null) {
                $out[$key] = $payload;
            }
        }

        // Reviews da página de produto: o componente as busca EM SÉRIE depois
        // do produto (2 round-trips encadeados). Só dá para montar aqui porque
        // o id sai do preload do produto — a URL só traz slug/pacote.
        $productId = (int) ($out['product']['data']['id'] ?? 0);
        if ($productId > 0 && ! $this->gated('/marketplace/products/'.$productId.'/reviews')) {
            $reviews = $this->invoke(C\ListReviewsController::class, $request, ['id' => $productId]);
            if ($reviews !== null) {
                $out['product_reviews'] = $reviews;
            }
        }

        if ($out !== []) {
            $document->payload[self::PAYLOAD_KEY] = $out;
        }

        $this->hintHeroImage($document, $out);
    }

    /**
     * `<link rel="preload">` para a imagem principal da página de produto — o
     * elemento que costuma ser o LCP dessa tela.
     *
     * Sem isso o browser só descobre a imagem depois de baixar o forum.js,
     * bootar o SPA e renderizar. Como o produto agora vem no HTML, dá para
     * apontá-la já no `<head>` e baixar em paralelo com o JS.
     *
     * Só a imagem do detalhe: os cards da grade são ícones pequenos e já
     * nascem `loading="lazy"` — preload ali só competiria com o forum.js.
     *
     * Aponta a mesma variante WebP que o `<img>` vai pedir (capa `lg` nos
     * cursos, ícone `sm` nos demais), ou o original quando ela não existe.
     *
     * @param array<string, mixed> $out
     */
    protected function hintHeroImage(Document $document, array $out): void
    {
        $image = $out['product']['data']['image'] ?? null;

        // Nome de arquivo vem do banco: aceita só o formato que o disco público
        // usa (sem barra, sem `..`) antes de virar URL no <head>.
        if (! is_string($image) || preg_match('/^[A-Za-z0-9._-]{1,180}$/', $image) !== 1 || str_contains($image, '..')) {
            return;
        }

        $size = ! empty($out['product']['data']['course']) ? 'lg' : 'sm';
        $variants = $this->container->make(ProductImageVariants::class);
        $href = $variants->has($image, $size) ? ProductImageVariants::path($image, $size) : $image;

        $document->preloads[] = [
            'href'          => '/assets/marketplace/'.$href,
            'as'            => 'image',
            'fetchpriority' => 'high',
        ];
    }

    /**
     * Um path de API está barrado por kill-switch (multivendedor ou feature)?
     * Delega aos MESMOS middlewares que barram a rota real — padrões num lugar
     * só, e uma superfície nova nasce coberta nos dois caminhos.
     */
    protected function gated(string $apiPath): bool
    {
        try {
            // Resolvidos uma vez por request: são consultados uma vez por spec.
            $this->sellersGate ??= $this->container->make(SellersGateMiddleware::class);
            $this->featureGate ??= $this->container->make(FeatureGateMiddleware::class);

            return $this->sellersGate->blocks($apiPath) || $this->featureGate->blocks($apiPath);
        } catch (\Throwable) {
            // Fail-closed: sem conseguir consultar o gate, não embute nada.
            return true;
        }
    }

    /**
     * Roda um controller da API com o request do fórum e devolve o envelope JSON
     * decodificado (o mesmo `{data: ...}` que o XHR receberia), ou null se falhar.
     *
     * @param class-string              $controller
     * @param array<string, mixed>|null $params     query string a IMPOR (null = usa a do request,
     *                                              que já traz os params da rota do frontend)
     *
     * @return array<string, mixed>|null
     */
    protected function invoke(string $controller, ServerRequestInterface $request, ?array $params): ?array
    {
        try {
            if ($params !== null) {
                $request = $request->withQueryParams($params);
            }

            $response = $this->container->make($controller)->handle($request);

            if ($response->getStatusCode() >= 300) {
                return null;
            }

            $decoded = json_decode((string) $response->getBody(), true);

            return is_array($decoded) ? $decoded : null;
        } catch (\Throwable) {
            // Preload é otimização: falhou, o front cai no load assíncrono.
            return null;
        }
    }

    /**
     * Mapa rota do frontend → o que embutir. Cada item é
     * `chave => [controller, params|null, permite guest, path de API equivalente]`.
     * O path existe so para consultar os kill-switches (ver `gated()`).
     *
     * @return array<string, array{0: class-string, 1: array<string, mixed>|null, 2: bool, 3: string}>
     */
    protected function specsFor(string $routeName): array
    {
        $shop = [
            'shop_products'   => [C\ListProductsController::class, ['sort' => 'newest', 'limit' => self::SHOP_PER_PAGE, 'offset' => 0], true, '/marketplace/products'],
            'shop_categories' => [C\ListCategoriesController::class, [], true, '/marketplace/categories'],
            'shop_tags'       => [C\ListTagsController::class, [], true, '/marketplace/tags'],
            'shop_bundles'    => [C\ListBundlesController::class, [], true, '/marketplace/bundles'],
        ];

        $specs = match ($routeName) {
            // ── Loja (Discover): 4 chamadas do 1º paint viram 0 ────────────
            'marketplace.shop',
            'marketplace.shop.legacy' => $shop,

            // ── Detalhe do produto: produto + reviews (eram 2 RTs em série) ─
            // /product/{id} fica de fora de propósito: a página redireciona
            // para a URL canônica e remonta, o que descartaria o preload.
            'marketplace.item',
            'marketplace.extension' => [
                'product'  => [C\ShowProductController::class, null, true, '/marketplace/products'],
                // O botão de coração é o único consumidor do store da wishlist e
                // só existe nesta página — na grade da loja seria query perdida.
                'wishlist' => [C\ListMyWishlistController::class, [], false, '/marketplace/my/wishlist'],
            ],

            // ── Vitrines públicas ──────────────────────────────────────────
            'marketplace.plans'         => ['plans'         => [C\ListPlansController::class, [], true, '/marketplace/plans']],
            'marketplace.collections'   => ['collections'   => [C\ListCollectionsController::class, [], true, '/marketplace/collections']],
            'marketplace.collection'    => ['collection'    => [C\ShowCollectionController::class, null, true, '/marketplace/collections/']],
            'marketplace.bundle'        => ['bundle'        => [C\ShowBundleController::class, null, true, '/marketplace/bundles/']],
            'marketplace.courses_store' => ['courses_store' => [C\ListCourseProductsController::class, [], true, '/marketplace/courses-store']],

            // ── Área do usuário ────────────────────────────────────────────
            'marketplace.account'         => ['account_stats'   => [C\ListMyStatsController::class, [], false, '/marketplace/my/stats']],
            'marketplace.orders'          => ['orders'          => [C\ListMyOrdersController::class, [], false, '/marketplace/my/orders']],
            'marketplace.downloads'       => ['downloads'       => [C\ListDownloadsController::class, [], false, '/marketplace/my/downloads']],
            'marketplace.wishlist'        => ['wishlist'        => [C\ListMyWishlistController::class, [], false, '/marketplace/my/wishlist']],
            'marketplace.subscriptions'   => ['subscriptions'   => [C\ListMySubscriptionsController::class, [], false, '/marketplace/my/subscriptions']],
            'marketplace.my_courses'      => ['my_courses'      => [C\ListMyCoursesController::class, [], false, '/marketplace/my/courses']],
            'marketplace.messages'        => ['conversations'   => [C\ListMyConversationsController::class, [], false, '/marketplace/my/conversations']],
            'marketplace.refund_requests' => ['refund_requests' => [C\ListMyRefundRequestsController::class, [], false, '/marketplace/my/refund-requests']],
            'marketplace.gift_cards'      => ['gift_cards'      => [C\ListMyGiftCardsController::class, [], false, '/marketplace/gift-cards/mine']],
            'marketplace.my_products'     => ['my_products'     => [C\ListMyProductsController::class, [], false, '/marketplace/my/products']],

            'marketplace.packages' => [
                'packages' => [C\ListMyPackagesController::class, [], false, '/marketplace/my/packages'],
                'tokens'   => [C\ListTokensController::class, [], false, '/marketplace/my/tokens'],
            ],

            // Cupons do vendedor: a página lista os produtos dele + os cupons.
            'marketplace.my_coupons' => [
                'my_products' => [C\ListMyProductsController::class, [], false, '/marketplace/my/products'],
                'my_coupons'  => [C\ListMyCouponsController::class, [], false, '/marketplace/my/coupons'],
            ],

            // Painel do vendedor: perfil da loja + analytics (cacheado 300s).
            'marketplace.store' => [
                'store'        => [C\ShowMyStoreController::class, [], false, '/marketplace/my/store'],
                'seller_stats' => [C\SellerStatsController::class, [], false, '/marketplace/my/seller-stats'],
            ],

            default => [],
        };

        // A categoria da loja só muda o filtro no front (o DiscoverView monta
        // igual), então a rota com slug recebe o mesmo preload da loja.
        if ($routeName === 'marketplace.shop.category' || $routeName === 'marketplace.shop.legacy.category') {
            $specs = $shop;
        }

        return $specs;
    }
}
