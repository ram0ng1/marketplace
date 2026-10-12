<?php

namespace Tests\Unit\Service\Cart;

use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Support\Collection;
use Mockery;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\Cart\CartTotalsCalculator;

/**
 * A conta dos totais saiu do CartManager para um colaborador puro; estes casos
 * fixam a aritmética (frete, frete grátis, desconto, fee do Stripe por dentro)
 * que os testes do CartQuoter só enxergam mockada.
 */
final class CartTotalsCalculatorTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
    }

    private function calculator(array $settings = []): CartTotalsCalculator
    {
        $repo = Mockery::mock(SettingsRepositoryInterface::class);
        $repo->shouldReceive('get')->andReturnUsing(fn ($key, $default = null) => $settings[$key] ?? $default);

        return new CartTotalsCalculator($repo);
    }

    private function productLine(float $price, int $quantity, bool $physical = false, float $shipping = 0.0): object
    {
        $product = new class($price, $physical, $shipping) {
            public function __construct(private float $price, private bool $physical, public float $shipping_cost)
            {
            }

            public function priceForLicense(?string $cycle, ?string $licenseType): float
            {
                return $this->price;
            }

            public function isPhysical(): bool
            {
                return $this->physical;
            }
        };

        return (object) [
            'bundle_id' => null, 'bundle' => null, 'product' => $product,
            'quantity' => $quantity, 'selected_cycle' => null, 'license_type' => null,
        ];
    }

    private function bundleLine(float $price, int $quantity): object
    {
        return (object) [
            'bundle_id' => 5, 'bundle' => (object) ['price' => $price], 'product' => null,
            'quantity' => $quantity, 'selected_cycle' => null, 'license_type' => null,
        ];
    }

    public function test_digital_and_bundle_lines_sum_without_shipping_or_fee(): void
    {
        $totals = $this->calculator()->calculate(new Collection([
            $this->productLine(100.0, 1),
            $this->bundleLine(30.0, 2),
        ]));

        $this->assertSame(160.0, $totals['subtotal']);
        $this->assertSame(0.0, $totals['shipping']);
        $this->assertSame(0.0, $totals['stripe_fee']);
        $this->assertSame(160.0, $totals['total']);
        $this->assertSame(3, $totals['count']);
    }

    public function test_physical_shipping_is_charged_per_unit_and_waived_over_the_threshold(): void
    {
        $lines = new Collection([$this->productLine(50.0, 2, true, 7.5)]);

        $charged = $this->calculator()->calculate($lines);
        $this->assertSame(15.0, $charged['shipping']);
        $this->assertSame(115.0, $charged['total']);

        $free = $this->calculator(['marketplace.free_shipping_over' => 80])->calculate($lines);
        $this->assertSame(0.0, $free['shipping']);
        $this->assertSame(100.0, $free['total']);
    }

    public function test_stripe_fee_is_grossed_up_over_the_net_after_discount(): void
    {
        $calculator = $this->calculator([
            'marketplace.stripe_fee_passthrough' => '1',
            'marketplace.stripe_enabled' => '1',
            'marketplace.stripe_fee_percent' => 3.99,
            'marketplace.stripe_fee_fixed' => 0.40,
        ]);

        $totals = $calculator->calculate(new Collection([$this->productLine(100.0, 1)]), 10.0);

        $this->assertSame(10.0, $totals['discount']);
        $this->assertSame(4.16, $totals['stripe_fee'], '(90 + 0,40) / (1 - 0,0399) - 90');
        $this->assertSame(94.16, $totals['total']);
    }

    public function test_fee_is_skipped_when_stripe_is_off_or_nothing_is_due(): void
    {
        $passthroughOnly = $this->calculator(['marketplace.stripe_fee_passthrough' => '1']);
        $this->assertSame(0.0, $passthroughOnly->calculate(new Collection([$this->productLine(100.0, 1)]))['stripe_fee']);

        $enabled = $this->calculator([
            'marketplace.stripe_fee_passthrough' => '1',
            'marketplace.stripe_enabled' => '1',
        ]);
        $covered = $enabled->calculate(new Collection([$this->productLine(20.0, 1)]), 50.0);
        $this->assertSame(0.0, $covered['stripe_fee']);
        $this->assertSame(0, $covered['total'], 'desconto maior que o carrinho nunca gera total negativo');
    }
}
