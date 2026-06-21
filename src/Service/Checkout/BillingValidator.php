<?php

namespace Ramon\Marketplace\Service\Checkout;

use Illuminate\Support\Collection;

class BillingValidator
{
    private const CAPS = [
        'full_name' => 200, 'phone'    => 50,
        'address1'  => 200, 'address2' => 200,
        'city'      => 100, 'postcode' => 30, 'country' => 80,
        'email'     => 200,
    ];

    public static function sanitize(array $raw): array
    {
        $out = [];
        foreach (self::CAPS as $field => $max) {
            $v = $raw[$field] ?? null;
            if (! is_string($v)) continue;
            $v = trim(mb_substr($v, 0, $max));
            $v = str_replace(["\r", "\n", "\0"], ['', ' ', ''], $v);
            $out[$field] = $v;
        }
        if (! empty($out['email']) && ! filter_var($out['email'], FILTER_VALIDATE_EMAIL)) {
            $out['email'] = '';
        }
        return $out;
    }

    /**
     * Verifica obrigatórios. Retorna o nome do primeiro campo faltando ou null.
     *
     * @param Collection<int,\Ramon\Marketplace\CartItem> $items
     */
    public static function missingField(array $billing, Collection $items): ?string
    {
        $hasPhysical = $items->contains(fn ($i) => $i->product && $i->product->isPhysical());
        $required = $hasPhysical
            ? ['full_name', 'email', 'address1', 'city', 'postcode', 'country']
            : ['email'];

        foreach ($required as $f) {
            if (empty($billing[$f])) return $f;
        }
        return null;
    }
}
