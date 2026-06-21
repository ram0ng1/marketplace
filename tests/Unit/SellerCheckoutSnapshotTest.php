<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Regressão: o checkout DEVE snapshotar `seller_id` em cada `OrderItem::create`
 * do CheckoutOrderBuilder. Sem isso, o item de produto de vendedor nasce sem
 * dono → SellerSettlement não cria o Transfer (sem repasse) e
 * SellerReviewService::hasPurchased() retorna false (sem prova de compra para
 * avaliar). Foi exatamente o bug observado (order_items.seller_id NULL).
 */
final class SellerCheckoutSnapshotTest extends TestCase
{
    public function test_every_order_item_create_snapshots_seller_id(): void
    {
        $source = file_get_contents(__DIR__ . '/../../src/Service/Checkout/CheckoutOrderBuilder.php');
        $this->assertNotFalse($source);

        $blocks = $this->extractCreateBlocks($source);
        $this->assertNotEmpty($blocks, 'CheckoutOrderBuilder deve criar OrderItem via OrderItem::create([...])');

        foreach ($blocks as $i => $block) {
            $this->assertStringContainsString(
                "'seller_id'",
                $block,
                "OrderItem::create #$i deve incluir 'seller_id' (snapshot do dono do produto)"
            );
        }
    }

    /**
     * Recorta cada array de `OrderItem::create([ ... ])` caminhando do `[` até o
     * `]` pareado, contando o depth.
     *
     * @return list<string>
     */
    private function extractCreateBlocks(string $source): array
    {
        $blocks = [];
        $offset = 0;
        while (($pos = strpos($source, 'OrderItem::create([', $offset)) !== false) {
            $open   = $pos + strlen('OrderItem::create(');
            $depth  = 0;
            $cursor = $open;
            $len    = strlen($source);
            while ($cursor < $len) {
                $c = $source[$cursor];
                if ($c === '[') {
                    $depth++;
                } elseif ($c === ']') {
                    $depth--;
                    if ($depth === 0) {
                        break;
                    }
                }
                $cursor++;
            }
            $blocks[] = substr($source, $open, $cursor - $open + 1);
            $offset   = $cursor + 1;
        }

        return $blocks;
    }
}
