<?php

namespace Ramon\Marketplace\Tests\Unit\Service\Checkout;

use Laminas\Diactoros\ServerRequest;
use Mockery;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\GiftCard;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\Checkout\CartQuoter;
use Ramon\Marketplace\Service\GiftCardService;

/**
 * A cotação do checkout tem que aplicar cupom e gift na MESMA ordem e com a
 * MESMA base do CheckoutPreparer: gift depois do cupom, taxa sobre o líquido.
 * Os totais em si vêm do CartManager (mockado); aqui garantimos o encadeamento.
 */
final class CartQuoterTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    public function test_quote_applies_gift_after_coupon_and_recomputes_totals_on_net(): void
    {
        $request = new ServerRequest();

        $coupon = Mockery::mock(Coupon::class);
        $coupon->shouldReceive('isScoped')->andReturn(false);
        $coupon->shouldReceive('calculateDiscount')->with(100.0)->andReturn(10.0);

        $card = Mockery::mock(GiftCard::class);

        $cart = Mockery::mock(CartManager::class);
        $cart->shouldReceive('totals')->with($request)->andReturn([
            'subtotal' => 100.0, 'shipping' => 0.0, 'discount' => 0.0, 'stripe_fee' => 4.57, 'total' => 104.57, 'count' => 1,
        ]);
        // 1ª chamada: só o cupom (para saber quanto do gift cabe).
        $cart->shouldReceive('totalsWith')->with($request, 10.0)->once()->andReturn([
            'subtotal' => 100.0, 'shipping' => 0.0, 'discount' => 10.0, 'stripe_fee' => 4.16, 'total' => 94.16, 'count' => 1,
        ]);
        // 2ª chamada: cupom + gift — é o que o cliente vê.
        $cart->shouldReceive('totalsWith')->with($request, 40.0)->once()->andReturn([
            'subtotal' => 100.0, 'shipping' => 0.0, 'discount' => 40.0, 'stripe_fee' => 2.91, 'total' => 62.91, 'count' => 1,
        ]);

        $gifts = Mockery::mock(GiftCardService::class);
        $gifts->shouldReceive('applicable')->with($card, 94.16)->once()->andReturn(30.0);

        $quote = (new CartQuoter($cart, $gifts))->quote($request, $coupon, $card);

        $this->assertSame(10.0, $quote['discount']);
        $this->assertSame(30.0, $quote['gift_applied']);
        $this->assertSame(2.91, $quote['totals']['stripe_fee']);
        $this->assertSame(62.91, $quote['totals']['total']);
    }

    public function test_quote_without_coupon_or_gift_returns_plain_totals(): void
    {
        $request = new ServerRequest();
        $cart = Mockery::mock(CartManager::class);
        $cart->shouldReceive('totalsWith')->with($request, 0.0)->once()->andReturn([
            'subtotal' => 50.0, 'shipping' => 0.0, 'discount' => 0.0, 'stripe_fee' => 2.5, 'total' => 52.5, 'count' => 1,
        ]);
        $gifts = Mockery::mock(GiftCardService::class);
        $gifts->shouldNotReceive('applicable');

        $quote = (new CartQuoter($cart, $gifts))->quote($request, null, null);

        $this->assertSame(0.0, $quote['discount']);
        $this->assertSame(0.0, $quote['gift_applied']);
        $this->assertSame(52.5, $quote['totals']['total']);
    }

    public function test_scoped_coupon_base_uses_license_price_of_eligible_items_only(): void
    {
        $request = new ServerRequest();

        $eligible = (object) [
            'quantity' => 2, 'selected_cycle' => null, 'license_type' => 'regular',
            'product' => new class {
                public int $id = 1;
                public ?int $seller_id = 7;
                public function priceForLicense($cycle, $license): float { return 30.0; }
            },
        ];
        $otherSeller = (object) [
            'quantity' => 1, 'selected_cycle' => null, 'license_type' => 'regular',
            'product' => new class {
                public int $id = 2;
                public ?int $seller_id = 8;
                public function priceForLicense($cycle, $license): float { return 999.0; }
            },
        ];

        $coupon = Mockery::mock(Coupon::class);
        $coupon->shouldReceive('isScoped')->andReturn(true);
        $coupon->shouldReceive('isSellerScoped')->andReturn(true);
        $coupon->shouldReceive('getAttribute')->with('seller_id')->andReturn(7);
        $coupon->shouldReceive('appliesToProduct')->with(1)->andReturn(true);

        $cart = Mockery::mock(CartManager::class);
        $cart->shouldReceive('items')->with($request)->andReturn(collect([$eligible, $otherSeller]));
        $cart->shouldNotReceive('totals');

        $base = (new CartQuoter($cart, Mockery::mock(GiftCardService::class)))->couponBase($request, $coupon);

        $this->assertSame(60.0, $base);
    }
}
