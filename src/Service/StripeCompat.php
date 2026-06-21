<?php

namespace Ramon\Marketplace\Service;

use Stripe\Subscription as StripeSubscription;
use Stripe\StripeObject;

class StripeCompat
{
    public static function periodEnd(StripeSubscription|StripeObject|array|null $sub): ?int
    {
        $sub = self::asObj($sub);
        $items = $sub?->items?->data ?? null;
        if (is_array($items) && isset($items[0]?->current_period_end)) {
            return (int) $items[0]->current_period_end;
        }
        return isset($sub?->current_period_end) ? (int) $sub->current_period_end : null;
    }

    public static function periodStart(StripeSubscription|StripeObject|array|null $sub): ?int
    {
        $sub = self::asObj($sub);
        $items = $sub?->items?->data ?? null;
        if (is_array($items) && isset($items[0]?->current_period_start)) {
            return (int) $items[0]->current_period_start;
        }
        return isset($sub?->current_period_start) ? (int) $sub->current_period_start : null;
    }

    /**
     * Devolve o ID da Subscription a partir de um objeto Invoice.
     * Em basil/dahlia o campo vive em `invoice.parent.subscription_details.subscription`.
     * Em acacia vinha em `invoice.subscription`.
     */
    public static function invoiceSubscriptionId(StripeObject|array|null $invoice): ?string
    {
        $invoice = self::asObj($invoice);
        $nested = $invoice?->parent?->subscription_details?->subscription ?? null;
        if (is_string($nested) && $nested !== '') return $nested;
        if (is_object($nested) && isset($nested->id)) return (string) $nested->id;

        $top = $invoice?->subscription ?? null;
        if (is_string($top) && $top !== '') return $top;
        if (is_object($top) && isset($top->id)) return (string) $top->id;
        return null;
    }

    private static function asObj(mixed $value): ?object
    {
        if ($value === null) return null;
        if (is_array($value)) return (object) $value;
        return $value;
    }
}
