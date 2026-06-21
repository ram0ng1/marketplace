<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Mockery;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\CurrencyFormatter;

/**
 * Formatação de moeda e conversão para a menor unidade da Stripe (cents). O
 * arredondamento de `toStripeAmount` é o ponto sensível: passar centavos
 * errados para a Stripe gera cobrança incorreta.
 */
final class CurrencyFormatterTest extends TestCase
{
    /**
     * @param array<string, string> $overrides
     */
    private function formatter(array $overrides = []): CurrencyFormatter
    {
        $settings = Mockery::mock(SettingsRepositoryInterface::class);
        $settings->shouldReceive('get')->andReturnUsing(
            fn ($key, $default = null) => $overrides[$key] ?? $default
        );

        return new CurrencyFormatter($settings);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    public function test_code_is_uppercased(): void
    {
        $this->assertSame('USD', $this->formatter(['marketplace.currency' => 'usd'])->code());
        $this->assertSame('BRL', $this->formatter()->code());
    }

    public function test_format_uses_brl_defaults_with_symbol_before(): void
    {
        $this->assertSame('R$ 1.234,50', $this->formatter()->format(1234.5));
    }

    public function test_format_respects_after_position(): void
    {
        $formatted = $this->formatter(['marketplace.currency_position' => 'after'])->format(1234.5);

        $this->assertSame('1.234,50 R$', $formatted);
    }

    public function test_format_accepts_string_amount(): void
    {
        $this->assertSame('R$ 19,90', $this->formatter()->format('19.90'));
    }

    public function test_to_stripe_amount_rounds_to_cents(): void
    {
        $f = $this->formatter();

        $this->assertSame(1999, $f->toStripeAmount(19.99));
        $this->assertSame(1000, $f->toStripeAmount(10.00));
        $this->assertSame(1990, $f->toStripeAmount('19.90'));
        $this->assertSame(1100, $f->toStripeAmount(10.999));
        $this->assertSame(7, $f->toStripeAmount(0.07));
        $this->assertSame(0, $f->toStripeAmount(0));
    }
}
