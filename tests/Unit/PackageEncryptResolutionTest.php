<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Product;

/**
 * A escolha "criptografar / não criptografar o pacote Composer" (coluna
 * `package_encrypt`) precisa resolver para `true` quando ausente/null — linhas
 * anteriores à migração mantêm o comportamento legado (ofuscação sempre ligada)
 * — e espelhar o booleano quando definido. É o valor passado como
 * `stripAndObfuscate` ao {@see \Ramon\Marketplace\Job\ProcessUploadedZipJob}.
 */
final class PackageEncryptResolutionTest extends TestCase
{
    public function test_missing_column_defaults_to_encrypt(): void
    {
        $p = new Product();
        $this->assertTrue($p->shouldEncryptPackage());
    }

    public function test_null_defaults_to_encrypt(): void
    {
        $p = new Product();
        $p->package_encrypt = null;
        $this->assertTrue($p->shouldEncryptPackage());
    }

    public function test_true_keeps_encryption(): void
    {
        $p = new Product();
        $p->package_encrypt = true;
        $this->assertTrue($p->shouldEncryptPackage());
    }

    public function test_false_disables_encryption(): void
    {
        $p = new Product();
        $p->package_encrypt = false;
        $this->assertFalse($p->shouldEncryptPackage());
    }
}
