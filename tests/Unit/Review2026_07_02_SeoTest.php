<?php

namespace Tests\Unit;

use Flarum\Foundation\Config;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Api\Controller\SitemapController;

/**
 * SEO (JSON-LD + sitemap): o structured data schema.org é injetado com os flags
 * anti-breakout (§37), e o sitemap resolve a URL canônica por produto e filtra
 * visibilidade. Comportamental para productPath; source-analysis para a fiação.
 */
final class Review2026_07_02_SeoTest extends TestCase
{
    private function src(string $relative): string
    {
        $source = file_get_contents(__DIR__ . '/../../' . $relative);
        $this->assertNotFalse($source, "não foi possível ler $relative");

        return $source;
    }

    public function test_jsonld_injected_with_hex_flags(): void
    {
        $src = $this->src('src/Frontend/OgMetaContent.php');
        $this->assertStringContainsString('application/ld+json', $src);
        $this->assertStringContainsString('schema.org', $src);
        $this->assertStringContainsString("'Product'", $src);
        $this->assertStringContainsString('AggregateRating', $src);
        $this->assertStringContainsString('JSON_HEX_TAG', $src, 'flags anti-quebra de </script> (§37)');
    }

    public function test_sitemap_route_registered_and_filters_visibility(): void
    {
        $this->assertStringContainsString('marketplace.sitemap', $this->src('extend.php'));

        $ctrl = $this->src('src/Api/Controller/SitemapController.php');
        $this->assertStringContainsString('VISIBILITY_PUBLIC', $ctrl, 'só produtos públicos no sitemap');
    }

    public function test_sitemap_product_path(): void
    {
        $ctrl = new SitemapController(new Config(['url' => 'https://test.example']), new NullLogger());
        $method = new \ReflectionMethod(SitemapController::class, 'productPath');
        $method->setAccessible(true);

        $this->assertSame('/extension/acme/widget', $method->invoke($ctrl, 'acme/widget', null, 0));
        $this->assertSame('/item/meu-item', $method->invoke($ctrl, null, 'meu-item', 0));
        $this->assertSame('/product/42', $method->invoke($ctrl, null, null, 42));
    }
}
