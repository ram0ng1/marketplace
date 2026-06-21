<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;

class CurrencyFormatter
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    public function code(): string
    {
        return strtoupper($this->settings->get('marketplace.currency', 'BRL'));
    }

    public function symbol(): string
    {
        return $this->settings->get('marketplace.currency_symbol', 'R$');
    }

    public function position(): string
    {
        return $this->settings->get('marketplace.currency_position', 'before');
    }

    public function format(float|string $amount): string
    {
        $amount = (float) $amount;
        $dec = $this->settings->get('marketplace.decimal_separator', ',');
        $thou = $this->settings->get('marketplace.thousand_separator', '.');
        $num = number_format($amount, 2, $dec, $thou);

        return $this->position() === 'after'
            ? $num . ' ' . $this->symbol()
            : $this->symbol() . ' ' . $num;
    }

    /** Stripe expects smallest unit (cents). */
    public function toStripeAmount(float|string $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }
}
