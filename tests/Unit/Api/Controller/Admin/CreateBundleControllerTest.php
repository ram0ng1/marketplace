<?php

namespace Tests\Unit\Api\Controller\Admin;

use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Api\Controller\Admin\CreateBundleController;
use ReflectionMethod;

/**
 * Regressão do bug F2 (bundle admin) — antes do fix, esta rota aceitava
 * silenciosamente o shape legado `[25, 26]` (lista plana de IDs) e salvava
 * o bundle SEM nenhum produto atrelado, porque o `array_column` retornava
 * vazio. A UI nova posta `[{product_id:25,quantity:1}, ...]`; integrações
 * antigas (scripts curl, importadores) saíam órfãs no DB.
 *
 * `normalizeProductsInput` é o gate único — strict shape ou erro tipado.
 * Testa via reflection porque o método é protected (faz parte do contrato
 * interno do controller).
 */
final class CreateBundleControllerTest extends TestCase
{
    private function invokeNormalize(mixed $raw): array|string
    {
        $controller = new CreateBundleController();
        $ref = new ReflectionMethod($controller, 'normalizeProductsInput');
        $ref->setAccessible(true);
        return $ref->invoke($controller, $raw);
    }

    public function test_legacy_flat_id_list_is_rejected_with_invalid_products_shape(): void
    {
        $this->assertSame('invalid_products_shape', $this->invokeNormalize([25, 26]));
    }

    public function test_non_array_input_is_rejected(): void
    {
        $this->assertSame('invalid_products_shape', $this->invokeNormalize('25,26'));
        $this->assertSame('invalid_products_shape', $this->invokeNormalize(null));
    }

    public function test_zero_or_negative_product_id_is_rejected(): void
    {
        $this->assertSame('invalid_product_id', $this->invokeNormalize([['product_id' => 0]]));
        $this->assertSame('invalid_product_id', $this->invokeNormalize([['product_id' => -1]]));
    }

    public function test_canonical_object_shape_is_normalized_with_quantity_defaults(): void
    {
        $result = $this->invokeNormalize([
            ['product_id' => 25],
            ['product_id' => 26, 'quantity' => 3],
            ['product_id' => 27, 'quantity' => 0],
        ]);

        $this->assertSame([
            ['product_id' => 25, 'quantity' => 1],
            ['product_id' => 26, 'quantity' => 3],
            ['product_id' => 27, 'quantity' => 1],
        ], $result);
    }
}
