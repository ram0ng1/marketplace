<?php

namespace Tests\Unit\Service\Checkout;

use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Support\Collection;
use Laminas\Diactoros\ServerRequest;
use Mockery;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\Checkout\CheckoutPreparer;
use Ramon\Marketplace\Service\Checkout\CheckoutValidationException;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\GiftCardService;

/**
 * Cobre o follow-up §53 (handler gordo decomposto). O `CheckoutPreparer`
 * é o gate único de validação pré-builder. Cada ramo de falha precisa
 * lançar `CheckoutValidationException` com payload tipado — sem isso o
 * controller volta a misturar `new JsonResponse()` espalhado e o erro
 * vira string genérica para o usuário.
 *
 * Cobre os ramos sem DB:
 *   1. billing.email ausente -> missing_field
 *   2. subscription sem login -> login_required_for_subscription
 *   3. mixed_cart com cupom reservado -> releaseReservation chamado
 */
final class CheckoutPreparerTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    private function makePreparer(
        ?CartManager $cart = null,
        ?CouponService $coupons = null,
        ?SettingsRepositoryInterface $settings = null,
    ): CheckoutPreparer {
        return new CheckoutPreparer(
            $cart    ?? Mockery::mock(CartManager::class),
            $coupons ?? Mockery::mock(CouponService::class),
            Mockery::mock(GiftCardService::class)->shouldIgnoreMissing(),
            $settings ?? Mockery::mock(SettingsRepositoryInterface::class)
                ->shouldReceive('get')->andReturn('0')->byDefault()->getMock(),
            Mockery::mock(LoggerInterface::class)->shouldIgnoreMissing(),
        );
    }

    public function test_missing_email_in_billing_throws_missing_field_with_422(): void
    {
        $preparer = $this->makePreparer();
        $request  = (new ServerRequest())->withParsedBody(['billing' => []]);
        $items    = new Collection();

        try {
            $preparer->prepare($request, $items);
            $this->fail('expected CheckoutValidationException');
        } catch (CheckoutValidationException $e) {
            $this->assertSame(422, $e->status());
            $this->assertSame('missing_field', $e->payload()['error']);
            $this->assertSame('email', $e->payload()['field']);
        }
    }

    public function test_missing_age_confirmation_throws_422(): void
    {
        $preparer = $this->makePreparer();
        $request  = (new ServerRequest())->withParsedBody(['billing' => ['email' => 'a@example.com']]);

        try {
            $preparer->prepare($request, new Collection());
            $this->fail('Esperava CheckoutValidationException');
        } catch (CheckoutValidationException $e) {
            $this->assertSame('age_confirmation_required', $e->payload()['error']);
            $this->assertSame(422, $e->status());
        }
    }

    public function test_subscription_in_cart_without_logged_actor_throws_login_required(): void
    {
        $settings = Mockery::mock(SettingsRepositoryInterface::class);
        $settings->shouldReceive('get')->with('marketplace.auto_create_user', '0')->andReturn('0');
        $settings->shouldReceive('get')->andReturn('0')->byDefault();

        $cart = Mockery::mock(CartManager::class);
        $cart->shouldReceive('totalsWith')->andReturn([
            'subtotal' => 50.0, 'shipping' => 0.0, 'discount' => 0.0,
            'stripe_fee' => 0.0, 'total' => 50.0, 'count' => 1,
        ]);

        $subscriptionItem = (object) [
            'product' => new class {
                public ?string $type = 'subscription';
                public ?bool $manual_activation = false;
                public function isSubscription(): bool { return true; }
                public function isFree(): bool         { return false; }
                public function isPhysical(): bool     { return false; }
            },
        ];
        $items = new Collection([$subscriptionItem]);

        $preparer = $this->makePreparer($cart, null, $settings);
        $request  = (new ServerRequest())->withParsedBody([
            'billing' => ['email' => 'guest@example.com'],
            'age_confirmed' => true,
        ]);

        $this->expectException(CheckoutValidationException::class);
        $this->expectExceptionMessage('login_required_for_subscription');
        $preparer->prepare($request, $items);
    }

    public function test_mixed_cart_after_coupon_reserved_releases_reservation(): void
    {
        $coupon = Mockery::mock(Coupon::class);
        $coupon->shouldReceive('calculateDiscount')->andReturn(5.0);
        $coupon->shouldReceive('isSellerScoped')->andReturn(false);
        // couponBase() passou a testar isScoped() (vendedor OU produto). Cupom de
        // plataforma sem escopo de produto = não escopado → subtotal cheio (legado).
        $coupon->shouldReceive('isScoped')->andReturn(false);

        $coupons = Mockery::mock(CouponService::class);
        $coupons->shouldReceive('resolve')->andReturn($coupon);
        $coupons->shouldReceive('tryReserve')->with($coupon)->andReturn(true);
        $coupons->shouldReceive('releaseReservation')->with($coupon)->once();

        $cart = Mockery::mock(CartManager::class);
        $cart->shouldReceive('totals')->andReturn([
            'subtotal' => 50.0, 'shipping' => 0.0, 'discount' => 0.0,
            'stripe_fee' => 0.0, 'total' => 50.0, 'count' => 2,
        ]);
        $cart->shouldReceive('totalsWith')->andReturn([
            'subtotal' => 50.0, 'shipping' => 0.0, 'discount' => 5.0,
            'stripe_fee' => 0.0, 'total' => 45.0, 'count' => 2,
        ]);

        $sub = (object) [
            'product' => new class {
                public ?string $type = 'subscription';
                public ?bool $manual_activation = false;
                public function isSubscription(): bool { return true; }
                public function isFree(): bool         { return false; }
                public function isPhysical(): bool     { return false; }
            },
        ];
        $oneTime = (object) [
            'product' => new class {
                public function isSubscription(): bool { return false; }
                public function isFree(): bool         { return false; }
                public function isPhysical(): bool     { return false; }
                public ?bool $manual_activation = false;
                public ?string $type = 'digital';
            },
        ];
        $items = new Collection([$sub, $oneTime]);

        $preparer = $this->makePreparer($cart, $coupons);
        $request  = (new ServerRequest())->withParsedBody([
            'billing'     => ['email' => 'x@example.com'],
            'coupon_code' => 'SAVE5',
            'age_confirmed' => true,
        ]);

        try {
            $preparer->prepare($request, $items);
            $this->fail('expected CheckoutValidationException for mixed_cart');
        } catch (CheckoutValidationException $e) {
            $this->assertSame('mixed_cart', $e->payload()['error']);
        }
    }
}
