<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Foundation\Config;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;

/**
 * Sitemap XML dos produtos públicos e listados — ajuda o Google a indexar cada
 * item da loja. Só produtos ativos e com visibilidade pública (private e
 * unlisted ficam de fora). Endpoint público, GET (isento de CSRF por método).
 */
class SitemapController implements RequestHandlerInterface
{
    /** Teto de URLs por sitemap (o limite do protocolo é 50k). */
    protected const MAX_URLS = 20000;

    public function __construct(
        protected Config $config,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $base = rtrim((string) $this->config->url(), '/');

        // Só produtos ativos e públicos (private/unlisted fora). visibility nula =
        // legado público, entra. A where-closure preserva o Eloquent Builder (um
        // whereNotIn direto o rebaixaria para o Query Builder).
        $products = Product::query()
            ->where('active', true)
            ->where(function ($q) {
                $q->whereNull('visibility')->orWhere('visibility', Product::VISIBILITY_PUBLIC);
            })
            ->orderByDesc('updated_at')
            ->limit(self::MAX_URLS + 1)
            ->get(['id', 'slug', 'package_name', 'updated_at']);

        if ($products->count() > self::MAX_URLS) {
            $products = $products->take(self::MAX_URLS);
            $this->logger->warning('[marketplace] sitemap truncado no teto de URLs', ['max' => self::MAX_URLS]);
        }

        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
        $xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        // As rows vêm como stdClass (a cadeia de query rebaixa o Eloquent Builder);
        // lemos por propriedade e resolvemos a URL a partir de primitivos.
        foreach ($products as $row) {
            $loc = $base . $this->productPath(
                $this->asString($row->package_name ?? null),
                $this->asString($row->slug ?? null),
                (int) ($row->id ?? 0),
            );
            $updatedAt = $this->asString($row->updated_at ?? null);
            $xml .= '  <url><loc>' . htmlspecialchars($loc, ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</loc>';
            if ($updatedAt !== null) {
                $xml .= '<lastmod>' . Carbon::parse($updatedAt)->toAtomString() . '</lastmod>';
            }
            $xml .= '</url>' . "\n";
        }
        $xml .= '</urlset>' . "\n";

        $body = new Stream('php://temp', 'wb+');
        $body->write($xml);
        $body->rewind();

        return new Response($body, 200, [
            'Content-Type'  => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    protected function productPath(?string $packageName, ?string $slug, int $id): string
    {
        if ($packageName !== null && str_contains($packageName, '/')) {
            [$vendor, $name] = explode('/', $packageName, 2);
            return '/extension/' . $vendor . '/' . $name;
        }
        if ($slug !== null && $slug !== '') {
            return '/item/' . $slug;
        }

        return '/product/' . $id;
    }

    protected function asString(mixed $value): ?string
    {
        return is_string($value) && $value !== '' ? $value : null;
    }
}
