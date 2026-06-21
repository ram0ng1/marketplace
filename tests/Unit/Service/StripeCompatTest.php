<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\StripeCompat;
use Stripe\StripeObject;

/**
 * Regressão do compat layer da Stripe (§55): o shape dos campos de período
 * migrou de `subscription.current_period_*` (acacia) para
 * `subscription.items.data[0].current_period_*` (basil/dahlia), e o id da
 * subscription saiu de `invoice.subscription` para
 * `invoice.parent.subscription_details.subscription`. Bumpar o SDK não pode
 * quebrar webhooks em flight — os dois shapes têm que ser lidos.
 */
final class StripeCompatTest extends TestCase
{
    public function test_period_end_reads_basil_items_shape(): void
    {
        $sub = StripeObject::constructFrom([
            'items' => ['data' => [['current_period_start' => 100, 'current_period_end' => 200]]],
        ]);

        $this->assertSame(200, StripeCompat::periodEnd($sub));
        $this->assertSame(100, StripeCompat::periodStart($sub));
    }

    public function test_period_end_falls_back_to_acacia_top_level(): void
    {
        $sub = StripeObject::constructFrom([
            'items'                => null,
            'current_period_start' => 888,
            'current_period_end'   => 999,
        ]);

        $this->assertSame(999, StripeCompat::periodEnd($sub));
        $this->assertSame(888, StripeCompat::periodStart($sub));
    }

    public function test_items_shape_wins_over_top_level_when_both_present(): void
    {
        $sub = StripeObject::constructFrom([
            'items'              => ['data' => [['current_period_end' => 200]]],
            'current_period_end' => 999,
        ]);

        $this->assertSame(200, StripeCompat::periodEnd($sub));
    }

    public function test_period_accepts_array_input(): void
    {
        $this->assertSame(999, StripeCompat::periodEnd(['items' => null, 'current_period_end' => 999]));
    }

    public function test_period_returns_null_when_absent(): void
    {
        $this->assertNull(StripeCompat::periodEnd(null));
        $this->assertNull(StripeCompat::periodStart(null));
        $this->assertNull(StripeCompat::periodEnd(StripeObject::constructFrom(['items' => null])));
    }

    public function test_invoice_subscription_id_reads_basil_nested_string(): void
    {
        $invoice = StripeObject::constructFrom([
            'parent'       => ['subscription_details' => ['subscription' => 'sub_basil']],
            'subscription' => null,
        ]);

        $this->assertSame('sub_basil', StripeCompat::invoiceSubscriptionId($invoice));
    }

    public function test_invoice_subscription_id_reads_basil_nested_object(): void
    {
        $invoice = StripeObject::constructFrom([
            'parent'       => ['subscription_details' => ['subscription' => ['id' => 'sub_obj']]],
            'subscription' => null,
        ]);

        $this->assertSame('sub_obj', StripeCompat::invoiceSubscriptionId($invoice));
    }

    public function test_invoice_subscription_id_falls_back_to_acacia_top_level(): void
    {
        $invoice = StripeObject::constructFrom(['parent' => null, 'subscription' => 'sub_acacia']);

        $this->assertSame('sub_acacia', StripeCompat::invoiceSubscriptionId($invoice));
    }

    public function test_invoice_subscription_id_reads_top_level_object(): void
    {
        $invoice = StripeObject::constructFrom(['parent' => null, 'subscription' => ['id' => 'sub_top']]);

        $this->assertSame('sub_top', StripeCompat::invoiceSubscriptionId($invoice));
    }

    public function test_invoice_subscription_id_returns_null_when_absent(): void
    {
        $this->assertNull(StripeCompat::invoiceSubscriptionId(null));
        $this->assertNull(StripeCompat::invoiceSubscriptionId(StripeObject::constructFrom([
            'parent'       => null,
            'subscription' => null,
        ])));
    }
}
