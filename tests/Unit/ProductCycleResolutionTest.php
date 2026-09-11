<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Product;

/**
 * Produto anual com dual-billing adicionado ao carrinho sem ciclo explícito
 * ia pro Stripe como mensal (stripePriceIdFor(null) caía no Price mensal).
 * O ciclo nulo tem que resolver pro billing_cycle do produto.
 */
final class ProductCycleResolutionTest extends TestCase
{
    private function product(string $billingCycle, ?float $yearly): Product
    {
        $p = new Product();
        $p->billing_cycle           = $billingCycle;
        $p->price                   = 10.0;
        $p->price_yearly            = $yearly;
        $p->stripe_price_id         = 'price_month';
        $p->stripe_price_id_yearly  = $yearly !== null ? 'price_year' : null;

        return $p;
    }

    public function test_yearly_dual_product_without_cycle_uses_yearly_price(): void
    {
        $p = $this->product('yearly', 100.0);

        $this->assertTrue($p->hasDualBilling());
        $this->assertSame('yearly', $p->resolveCycle(null));
        $this->assertSame('price_year', $p->stripePriceIdFor(null));
        $this->assertSame(100.0, $p->priceFor(null));
    }

    public function test_yearly_dual_product_respects_explicit_monthly_choice(): void
    {
        $p = $this->product('yearly', 100.0);

        $this->assertSame('monthly', $p->resolveCycle('monthly'));
        $this->assertSame('price_month', $p->stripePriceIdFor('monthly'));
        $this->assertSame(10.0, $p->priceFor('monthly'));
    }

    public function test_monthly_dual_product_defaults_to_monthly_and_accepts_yearly(): void
    {
        $p = $this->product('monthly', 100.0);

        $this->assertSame('monthly', $p->resolveCycle(null));
        $this->assertSame('price_month', $p->stripePriceIdFor(null));
        $this->assertSame('yearly', $p->resolveCycle('yearly'));
        $this->assertSame('price_year', $p->stripePriceIdFor('yearly'));
    }

    public function test_single_cycle_product_ignores_requested_cycle(): void
    {
        $p = $this->product('yearly', null);

        $this->assertFalse($p->hasDualBilling());
        $this->assertSame('yearly', $p->resolveCycle('monthly'));
        $this->assertSame('price_month', $p->stripePriceIdFor('monthly'), 'sem dual-billing só existe um Price (o principal)');
        $this->assertSame(10.0, $p->priceFor(null));
    }

    public function test_invalid_cycle_falls_back_to_billing_cycle(): void
    {
        $p = $this->product('yearly', 100.0);

        $this->assertSame('yearly', $p->resolveCycle('weekly'));
        $this->assertSame('price_year', $p->stripePriceIdFor('weekly'));
    }
}
