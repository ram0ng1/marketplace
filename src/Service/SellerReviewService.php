<?php

namespace Ramon\Marketplace\Service;

use Flarum\User\User;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\SellerReview;

/**
 * Regras das avaliações de vendedor: prova de compra (anti-fraude), saneamento
 * do texto (mesmo allowlist das reviews de produto) e o rollup da nota da loja.
 */
class SellerReviewService
{
    /** O ator comprou algo deste vendedor (pedido pago, não cancelado/reembolsado)? */
    public function hasPurchased(?User $actor, Seller $seller): bool
    {
        if ($actor === null || $actor->isGuest()) {
            return false;
        }

        return OrderItem::query()
            ->where('seller_id', (int) $seller->id)
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', (int) $actor->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->exists();
    }

    /** Id de um pedido pago do ator com este vendedor — a prova guardada na review. */
    public function proofOrderId(User $actor, Seller $seller): ?int
    {
        $value = OrderItem::query()
            ->where('seller_id', (int) $seller->id)
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', (int) $actor->id)
                ->where('payment_status', 'paid'))
            ->value('order_id');

        return $value !== null ? (int) $value : null;
    }

    public function sanitize(string $raw, int $max = 2000): string
    {
        $text = mb_substr(trim($raw), 0, $max);
        $text = strip_tags($text);
        $text = str_replace(["\0", "\r"], ['', ''], $text);

        return preg_replace('/\s{3,}/u', '  ', $text) ?? $text;
    }

    /** Recalcula nota média e contagem da loja a partir das reviews aprovadas. */
    public function recompute(Seller $seller): void
    {
        $query = SellerReview::query()
            ->where('seller_id', (int) $seller->id)
            ->where('approved', true);

        $count = (clone $query)->count();
        $avg = $count > 0 ? (float) (clone $query)->avg('rating') : 0.0;

        $seller->rating_count = $count;
        $seller->rating_avg = round($avg, 2);
        $seller->save();
    }
}
