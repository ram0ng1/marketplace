<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\User\User;
use Illuminate\Support\Collection;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductGrant;
use Ramon\Marketplace\Subscription;

/**
 * Centraliza a lógica de "este usuário tem acesso ativo a este produto?".
 *
 * Antes vivia duplicada em ListProductsController e ShowProductController.
 * A feature de produto privado precisou de um único ponto de verdade — visi-
 * bilidade reusa as mesmas regras de ownership pra decidir se o user vê
 * um produto privado.
 *
 * "Acesso ativo" = qualquer um:
 *   - Subscription ACTIVE_STATUSES + GRACE_STATUSES, license não-revogada.
 *   - OrderItem em pedido pago e não-Cancelled/Refunded, license não-revogada,
 *     produto digital ou service (físicos são re-compráveis).
 *   - Excluindo pares (order_id, product_id) cuja Subscription correspondente
 *     foi marcada como cancelled via /admin → Subscriptions.
 */
class ProductOwnership
{
    /**
     * Subset dos product_ids que o usuário possui dentro do conjunto fornecido.
     * Duas queries totais; cobre N produtos por página sem N+1.
     */
    public function ownedFromSet(?User $actor, array $productIds): array
    {
        if (! $actor || $actor->isGuest() || empty($productIds)) return [];

        $subIds = Subscription::query()
            ->where('user_id', $actor->id)
            ->whereIn('product_id', $productIds)
            ->whereNull('license_revoked_at')
            ->whereIn('status', [
                ...Subscription::ACTIVE_STATUSES,
                ...Subscription::GRACE_STATUSES,
            ])
            ->pluck('product_id')
            ->all();

        $itemRows = OrderItem::query()
            ->whereIn('product_id', $productIds)
            ->whereNull('license_revoked_at')
            ->whereHas('product', fn ($q) => $q->whereIn('type', ['digital', 'service']))
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->get(['product_id', 'order_id']);

        // Pares (order_id, product_id) cuja Subscription correspondente foi
        // cancelled via admin (caminho que NÃO toca em Order.status).
        $cancelledPairs = Subscription::query()
            ->where('user_id', $actor->id)
            ->whereIn('product_id', $productIds)
            ->where('status', 'cancelled')
            ->get(['order_id', 'product_id'])
            ->mapWithKeys(fn ($s) => [$s->order_id . ':' . $s->product_id => true])
            ->all();

        $itemIds = $itemRows
            ->reject(fn ($r) => isset($cancelledPairs[$r->order_id . ':' . $r->product_id]))
            ->pluck('product_id')
            ->all();

        return array_values(array_unique(array_merge($subIds, $itemIds)));
    }

    /** Single product convenience. */
    public function owns(?User $actor, Product $product): bool
    {
        return in_array($product->id, $this->ownedFromSet($actor, [$product->id]), true);
    }

    /**
     * Cliente já passou pelo checkout deste produto algum dia, mesmo que
     * a licença atual esteja revogada (ex: trial expirou, admin revogou).
     * Diferente de owns(): owns olha pra "tem licença válida AGORA";
     * wasPurchasedBy olha pra "tem histórico". Usado pra visibilidade —
     * cliente ex-trial precisa continuar vendo o produto privado pra
     * eventualmente comprar.
     */
    public function wasPurchasedBy(?User $actor, Product $product): bool
    {
        if (! $actor || $actor->isGuest()) return false;
        return OrderItem::query()
            ->where('product_id', $product->id)
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->exists();
    }

    /**
     * Decide se o actor pode ver o produto (lista/detalhe/cart).
     * Para produtos privados: precisa de admin OR histórico de compra OR
     * grant ativo. Histórico inclui ordens com licença revogada (trial
     * vencido) — sem isso, ex-trial perde visibilidade pra reativar.
     */
    public function canView(?User $actor, Product $product): bool
    {
        if ($product->visibility !== Product::VISIBILITY_PRIVATE) return true;
        if ($actor && ! $actor->isGuest() && $actor->isAdmin())   return true;
        if ($this->wasPurchasedBy($actor, $product)) return true;
        return $this->hasActiveGrant($actor, $product);
    }

    /**
     * Existe ProductGrant ativo (não revogado, não expirado) para este
     * (user, product)? Usado tanto pelo gate de visibilidade quanto pelo
     * fluxo de checkout pra deixar o convidado pagar/comprar privados.
     */
    public function hasActiveGrant(?User $actor, Product $product): bool
    {
        if (! $actor || $actor->isGuest()) return false;
        return ProductGrant::query()
            ->where('product_id', $product->id)
            ->where('user_id', $actor->id)
            ->whereNull('revoked_at')
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', Carbon::now());
            })
            ->exists();
    }

    /**
     * Filtra uma collection de produtos pelos visíveis ao actor.
     * Útil em listagens em-memória (não substitui filtro SQL em paginação).
     */
    public function filterVisible(?User $actor, Collection $products): Collection
    {
        $privateIds = $products
            ->where('visibility', Product::VISIBILITY_PRIVATE)
            ->pluck('id')
            ->all();
        if (empty($privateIds)) return $products;
        if ($actor && ! $actor->isGuest() && $actor->isAdmin()) return $products;
        $owned   = array_flip($this->ownedFromSet($actor, $privateIds));
        $granted = array_flip($this->grantedFromSet($actor, $privateIds));
        return $products
            ->filter(fn (Product $p) => $p->visibility !== Product::VISIBILITY_PRIVATE
                || isset($owned[$p->id])
                || isset($granted[$p->id]))
            ->values();
    }

    /**
     * Subset de product_ids pra os quais o user tem grant ativo. Mesma forma
     * do ownedFromSet — uma query única, sem N+1.
     */
    public function grantedFromSet(?User $actor, array $productIds): array
    {
        if (! $actor || $actor->isGuest() || empty($productIds)) return [];
        return ProductGrant::query()
            ->where('user_id', $actor->id)
            ->whereIn('product_id', $productIds)
            ->whereNull('revoked_at')
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', Carbon::now());
            })
            ->pluck('product_id')
            ->all();
    }
}
