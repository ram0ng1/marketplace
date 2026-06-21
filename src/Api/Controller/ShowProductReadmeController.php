<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\MarkdownRenderer;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Service\TicketLinkSigner;

/**
 * Entrega o README (puxado do GitHub) renderizado em HTML seguro para a
 * aba do produto. Produtos privados exigem que o ator possa visualizá-lo.
 * As imagens (badges/imagens do repo, muitas vezes privadas) são
 * reescritas para um proxy assinado que as busca com o token.
 */
class ShowProductReadmeController implements RequestHandlerInterface
{
    /** Hosts cujas imagens passam pelo proxy autenticado. */
    protected const PROXY_HOSTS = [
        'github.com', 'raw.githubusercontent.com', 'camo.githubusercontent.com',
        'user-images.githubusercontent.com', 'objects.githubusercontent.com',
        'avatars.githubusercontent.com', 'img.shields.io', 'shields.io',
    ];

    public function __construct(
        protected MarkdownRenderer $renderer,
        protected ProductOwnership $ownership,
        protected TicketLinkSigner $signer,
        protected Config $config,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        $actor = RequestUtil::getActor($request);
        if (! $this->ownership->canView($actor, $product)) {
            throw new RouteNotFoundException();
        }

        if (empty($product->github_readme)) {
            return new JsonResponse(['error' => 'no_readme'], 404);
        }

        $html = $this->renderer->renderReadme((string) $product->github_readme, $product->github_repo ?: null);
        $html = $this->proxifyImages($html, (int) $product->id);

        return new JsonResponse([
            'data' => [
                'html'       => $html,
                'fetched_at' => $product->github_readme_fetched_at?->toIso8601String(),
            ],
        ], 200, ['Cache-Control' => 'public, max-age=300']);
    }

    /**
     * Reescreve `<img src>` de hosts confiáveis para o proxy assinado, para
     * que badges/imagens de repositórios privados carreguem (o servidor as
     * busca com o token). A assinatura impede que o proxy seja usado para
     * baixar URLs que não vieram deste README.
     */
    protected function proxifyImages(string $html, int $productId): string
    {
        $base = rtrim((string) $this->config->url(), '/') . '/api/marketplace/products/' . $productId . '/readme-image';

        return preg_replace_callback('/<img\b[^>]*>/i', function ($m) use ($base, $productId) {
            $tag = $m[0];
            if (! preg_match('/\bsrc=("|\')(.*?)\1/i', $tag, $s)) return $tag;
            $url = $s[2];
            $host = strtolower((string) parse_url($url, PHP_URL_HOST));
            if ($host === '' || ! in_array($host, self::PROXY_HOSTS, true)) {
                return $tag;
            }

            /* Badges de GitHub Actions de repo privado não são buscáveis com
               token (exigem sessão de navegador) — substitui por um rótulo de
               texto em vez de mostrar imagem quebrada. */
            $path = (string) parse_url($url, PHP_URL_PATH);
            if ($host === 'github.com' && str_contains($path, '/actions/') && str_ends_with($path, '/badge.svg')) {
                $alt = 'badge';
                if (preg_match('/\balt=("|\')(.*?)\1/i', $tag, $a) && trim($a[2]) !== '') $alt = $a[2];
                return '<span class="MarketplaceReadme-badge">' . htmlspecialchars($alt, ENT_QUOTES) . '</span>';
            }

            $signed = $this->signer->signParams($url, $productId);
            $proxy = $base . '?' . http_build_query([
                'u'       => $signed['token'],
                'expires' => $signed['expires'],
                'sig'     => $signed['sig'],
            ]);
            return preg_replace('/\bsrc=("|\')(.*?)\1/i', 'src=$1' . str_replace('$', '\\$', $proxy) . '$1', $tag, 1);
        }, $html) ?? $html;
    }
}
