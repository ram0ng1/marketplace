<?php

namespace Ramon\Marketplace\Frontend;

use Flarum\Foundation\Config;
use Flarum\Frontend\Document;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;

/**
 * Injeta meta tags OpenGraph/Twitter na resposta HTML quando a rota
 * servida é `/extension/{vendor}/{name}` — assim bots do Facebook,
 * Twitter, Discord, Slack etc. geram previews ricos sem precisar
 * executar o JavaScript do SPA.
 *
 * A imagem OG é gerada dinamicamente por OgImageController no endpoint
 * `/api/marketplace/products/{vendor}/{name}/og.png`.
 */
class OgMetaContent
{
    public function __construct(protected Config $config) {}

    public function __invoke(Document $document, ServerRequestInterface $request): void
    {
        $path = $request->getUri()->getPath();

        $product = null;
        $isExtensionRoute = false;
        if (preg_match('#^/extension/([^/]+)/([^/]+)/?$#', $path, $m)) {
            $isExtensionRoute = true;
            $product = Product::with('category', 'digital')
                ->where('package_name', $m[1] . '/' . $m[2])
                ->where('active', true)
                ->first();
        } elseif (preg_match('#^/item/([^/]+)/?$#', $path, $m)) {
            $product = Product::with('category', 'digital')
                ->where('slug', $m[1])
                ->where('active', true)
                ->first();
        }

        if (! $product) {
            return;
        }

        // Privado: não emite OG/SEO. Bots crawler verão página comum sem
        // preview — proteção adicional ao 404 do OgImageController.
        if ($product->isPrivate()) {
            return;
        }

        $base  = rtrim((string) $this->config->url(), '/');
        $url   = $base . $path;

        // OG image: sempre via endpoint do pacote quando houver package_name;
        // caso contrário usa uma imagem estática do produto, se existir.
        if ($product->package_name && str_contains($product->package_name, '/')) {
            [$v, $n] = explode('/', $product->package_name, 2);
            $img = $base . '/api/marketplace/products/' . $v . '/' . $n . '/og.png';
        } elseif ($product->image) {
            $img = $base . '/assets/marketplace/' . $product->image;
        } else {
            $img = '';
        }

        $title = $product->name;
        $desc  = $this->excerpt((string) ($product->description ?? ''), 200);
        if ($desc === '') {
            $desc = $isExtensionRoute
                ? 'Extension ' . $product->package_name
                : $product->name;
        }

        $document->title      = $title;
        $document->description = $desc;

        $document->head[] = '<meta property="og:type"        content="product">';
        $document->head[] = '<meta property="og:site_name"   content="' . $this->esc($this->config['offline_message'] ?? 'Marketplace') . '">';
        $document->head[] = '<meta property="og:url"         content="' . $this->esc($url)   . '">';
        $document->head[] = '<meta property="og:title"       content="' . $this->esc($title) . '">';
        $document->head[] = '<meta property="og:description" content="' . $this->esc($desc)  . '">';
        if ($img !== '') {
            $document->head[] = '<meta property="og:image"       content="' . $this->esc($img) . '">';
            $document->head[] = '<meta property="og:image:width"  content="1200">';
            $document->head[] = '<meta property="og:image:height" content="630">';
        }

        $document->head[] = '<meta name="twitter:card"        content="' . ($img !== '' ? 'summary_large_image' : 'summary') . '">';
        $document->head[] = '<meta name="twitter:title"       content="' . $this->esc($title) . '">';
        $document->head[] = '<meta name="twitter:description" content="' . $this->esc($desc)  . '">';
        if ($img !== '') {
            $document->head[] = '<meta name="twitter:image" content="' . $this->esc($img) . '">';
        }
    }

    protected function excerpt(string $text, int $max): string
    {
        $clean = trim(preg_replace('/\s+/u', ' ', strip_tags($text)));
        if (mb_strlen($clean) <= $max) return $clean;
        return mb_substr($clean, 0, $max - 1) . '…';
    }

    protected function esc(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
