<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Guardas estruturais das otimizações de consulta (out/2026). Cada uma trava um
 * padrão que custava queries ou linhas sem limite em rota quente; o teste falha
 * só se o padrão voltar.
 */
final class PerfRegressionTest extends TestCase
{
    private function source(string $relative): string
    {
        return (string) file_get_contents(__DIR__ . '/../../src/' . $relative);
    }

    public function test_product_page_does_not_eager_load_every_review(): void
    {
        $src = $this->source('Api/Controller/ShowProductController.php');

        $this->assertDoesNotMatchRegularExpression("/with\\(\\[[^\\]]*'reviews/", $src);
        $this->assertStringContainsString('approved_reviews_count', $src);
    }

    public function test_og_meta_reads_rating_and_count_from_the_product_select(): void
    {
        $src = $this->source('Frontend/OgMetaContent.php');

        $this->assertStringNotContainsString('->reviews()', $src);
        $this->assertStringContainsString('approved_reviews_count', $src);
    }

    public function test_cart_show_reuses_loaded_items_for_totals(): void
    {
        $this->assertStringContainsString(
            'totals($request, $cartItems)',
            $this->source('Api/Controller/ShowCartController.php'),
        );
    }
}
