<?php

declare(strict_types=1);

namespace Tests\Unit\Api\Controller;

use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Api\Controller\Admin\ListProductsAdminController;
use Ramon\Marketplace\Product;
use ReflectionMethod;

/**
 * LOG-001 — o modal de edição de produto é populado pela linha da lista admin
 * (não por um GET individual). Se a linha omite `package_encrypt`, o form cai no
 * default `true` e o PATCH do save sobrescreve um `package_encrypt=false` salvo,
 * revertendo silenciosamente a escolha do vendedor de entregar código legível.
 * A linha precisa carregar o valor real.
 */
#[Group('security')]
final class ListProductsPackageEncryptTest extends TestCase
{
    private function serializeRow(Product $p): array
    {
        $ref = new ReflectionMethod(ListProductsAdminController::class, 'serializeRow');
        $ref->setAccessible(true);

        return $ref->invoke(
            (new \ReflectionClass(ListProductsAdminController::class))->newInstanceWithoutConstructor(),
            $p,
        );
    }

    private function product(bool $encrypt): Product
    {
        $p = new Product();
        $p->id = 1;
        $p->name = 'Pkg';
        $p->type = 'digital';
        $p->package_name = 'vendor/pkg';
        $p->package_encrypt = $encrypt;
        // Relações pré-carregadas: evita lazy-load contra o banco no teste.
        $p->setRelation('category', null);
        $p->setRelation('seller', null);
        $p->setRelation('digital', null);
        $p->setRelation('linkedBook', null);
        $p->setRelation('tags', collect());

        return $p;
    }

    public function test_row_carries_package_encrypt_false(): void
    {
        $row = $this->serializeRow($this->product(false));

        $this->assertArrayHasKey('package_encrypt', $row, 'o campo precisa estar na linha da lista');
        $this->assertFalse($row['package_encrypt'], 'um false salvo precisa chegar ao modal como false');
    }

    public function test_row_carries_package_encrypt_true(): void
    {
        $row = $this->serializeRow($this->product(true));

        $this->assertTrue($row['package_encrypt']);
    }
}
