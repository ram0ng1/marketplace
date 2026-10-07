<?php

namespace Ramon\Marketplace\Frontend;

use Flarum\Foundation\Config;
use Flarum\Frontend\Document;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;

class OgMetaContent
{
    public function __construct(
        protected Config $config,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function __invoke(Document $document, ServerRequestInterface $request): void
    {
        $path = $request->getUri()->getPath();

        $product = null;
        $isExtensionRoute = false;
        // withAvg/withCount → nota e total de reviews saem no mesmo SELECT do
        // produto: o OG/JSON-LD inteiro custa uma query (crawler ou preview de link).
        $avg = fn ($q) => $q
            ->withAvg(['reviews as rating_avg' => fn ($r) => $r->where('approved', true)], 'rating')
            ->withCount(['reviews as approved_reviews_count' => fn ($r) => $r->where('approved', true)]);

        if (preg_match('#^/extension/([^/]+)/([^/]+)/?$#', $path, $m)) {
            $isExtensionRoute = true;
            $product = $avg(Product::query())
                ->where('package_name', $m[1] . '/' . $m[2])
                ->where('active', true)
                ->first();
        } elseif (preg_match('#^/item/([^/]+)/?$#', $path, $m)) {
            $product = $avg(Product::query())
                ->where('slug', $m[1])
                ->where('active', true)
                ->first();
        }

        if (! $product) {
            return;
        }

        if ($product->isPrivate()) {
            return;
        }

        $base  = rtrim((string) $this->config->url(), '/');
        $url   = $base . $path;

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
        $siteName = (string) ($this->settings->get('forum_title') ?: 'Marketplace');
        $document->head[] = '<meta property="og:site_name"   content="' . $this->esc($siteName) . '">';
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

        $this->injectJsonLd($document, $product, $url, $img, $title, $desc);
    }

    /**
     * Structured data schema.org (Product + Offer + AggregateRating) para rich
     * snippets no Google. O bloco é JSON com os flags JSON_HEX_* (§37): impede
     * quebra de `</script>` por qualquer campo (nome/descrição do produto).
     */
    protected function injectJsonLd(Document $document, Product $product, string $url, string $img, string $title, string $desc): void
    {
        $currency = (string) ($this->settings->get('marketplace.currency') ?: 'BRL');

        $availability = ($product->type === 'physical' && (int) $product->stock <= 0)
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock';

        $ld = [
            '@context'    => 'https://schema.org',
            '@type'       => 'Product',
            'name'        => $title,
            'description' => $desc,
            'url'         => $url,
        ];
        if ($img !== '') {
            $ld['image'] = $img;
        }
        $ld['offers'] = [
            '@type'         => 'Offer',
            'price'         => number_format((float) $product->price, 2, '.', ''),
            'priceCurrency' => $currency,
            'availability'  => $availability,
            'url'           => $url,
        ];

        $reviewCount = (int) $product->getAttribute('approved_reviews_count');
        if ($reviewCount > 0) {
            $ld['aggregateRating'] = [
                '@type'       => 'AggregateRating',
                'ratingValue' => (string) round($product->averageRating(), 1),
                'reviewCount' => $reviewCount,
            ];
        }

        // Num bloco <script>, o breakout só vem de `</script>`/`<!--`: JSON_HEX_TAG
        // (escapa `<`/`>`) + JSON_HEX_AMP bastam e mantêm o JSON-LD legível. Aspas
        // não precisam virar " aqui (não é atributo HTML).
        $json = json_encode(
            $ld,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP
        );

        $document->head[] = '<script type="application/ld+json">' . $json . '</script>';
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
