<?php

declare(strict_types=1);

namespace Tests\Unit\Service\Checkout;

use Illuminate\Support\Collection;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\Checkout\BillingValidator;

/**
 * §53/§64 — `sanitize` é a barreira de shape do billing: corta comprimento,
 * remove CR/LF/NUL (anti header/log injection) e zera e-mail inválido.
 * `missingField` decide os obrigatórios conforme o carrinho tem item físico.
 */
final class BillingValidatorTest extends TestCase
{
    public function test_caps_field_length(): void
    {
        $out = BillingValidator::sanitize(['full_name' => str_repeat('a', 300)]);

        $this->assertSame(200, mb_strlen($out['full_name']));
    }

    public function test_strips_crlf_and_null_bytes(): void
    {
        $out = BillingValidator::sanitize(['full_name' => "John\r\nDoe\0"]);

        $this->assertSame('John Doe', $out['full_name']);
    }

    public function test_non_string_values_are_skipped(): void
    {
        $out = BillingValidator::sanitize(['full_name' => 123, 'city' => ['x']]);

        $this->assertArrayNotHasKey('full_name', $out);
        $this->assertArrayNotHasKey('city', $out);
    }

    public function test_invalid_email_is_blanked(): void
    {
        $out = BillingValidator::sanitize(['email' => 'not-an-email']);

        $this->assertSame('', $out['email']);
    }

    public function test_valid_email_is_kept(): void
    {
        $out = BillingValidator::sanitize(['email' => 'buyer@example.com']);

        $this->assertSame('buyer@example.com', $out['email']);
    }

    public function test_unknown_fields_are_ignored(): void
    {
        $out = BillingValidator::sanitize(['evil' => 'x', 'is_admin' => '1']);

        $this->assertArrayNotHasKey('evil', $out);
        $this->assertArrayNotHasKey('is_admin', $out);
    }

    public function test_digital_cart_requires_only_email(): void
    {
        $items = new Collection([$this->item(false)]);

        $this->assertNull(BillingValidator::missingField(['email' => 'a@b.com'], $items));
        $this->assertSame('email', BillingValidator::missingField([], $items));
    }

    public function test_physical_cart_requires_full_shipping_fields(): void
    {
        $items = new Collection([$this->item(true)]);

        $this->assertSame(
            'address1',
            BillingValidator::missingField(['full_name' => 'X', 'email' => 'a@b.com'], $items)
        );

        $complete = [
            'full_name' => 'X', 'email' => 'a@b.com', 'address1' => 'St 1',
            'city' => 'Town', 'postcode' => '00000', 'country' => 'BR',
        ];
        $this->assertNull(BillingValidator::missingField($complete, $items));
    }

    /**
     * Item de carrinho mínimo: só precisa de `->product->isPhysical()` para
     * o `missingField`.
     */
    private function item(bool $physical): object
    {
        $product = new class($physical) {
            public function __construct(private bool $physical) {}

            public function isPhysical(): bool
            {
                return $this->physical;
            }
        };

        return new class($product) {
            public function __construct(public object $product) {}
        };
    }
}
