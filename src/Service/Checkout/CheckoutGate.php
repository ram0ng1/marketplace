<?php

namespace Ramon\Marketplace\Service\Checkout;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Illuminate\Support\Collection;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\ProductOwnership;

class CheckoutGate
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected ProductOwnership $ownership,
        protected CartManager $cart,
    ) {}

    /**
     * @param Collection<int,\Ramon\Marketplace\CartItem> $items
     */
    public function check(ServerRequestInterface $request, Collection $items): ?array
    {
        $actor = $this->actorOf($request);

        // Eager-load os produtos dos bundles uma única vez, antes dos guards
        // individuais — cada guard abaixo itera os filhos de bundle e, sem
        // isto, dependeria de um `loadMissing` defensivo espalhado por método
        // (frágil: uma refatoração que reconstrua `$items` reintroduz N+1).
        $this->ensureBundleProductsLoaded($items);

        if ($err = $this->privateAccess($items, $actor)) return $err;
        if ($err = $this->typeDisabled($items)) return $err;
        if ($err = $this->subscriptionsDisabled($items)) return $err;
        if ($err = $this->guestRestricted($items, $actor)) return $err;
        if ($err = $this->duplicates($request, $items)) return $err;
        if ($err = $this->poolStock($items)) return $err;
        return null;
    }

    /**
     * Garante que a relação `products` de todo bundle do carrinho esteja
     * carregada. `loadMissing` é idempotente; chamado uma vez aqui, os
     * guards seguintes leem `$it->bundle->products` sem nova query.
     *
     * @param Collection<int,\Ramon\Marketplace\CartItem> $items
     */
    protected function ensureBundleProductsLoaded(Collection $items): void
    {
        foreach ($items as $it) {
            $it->bundle?->loadMissing('products');
        }
    }

    /**
     * Produtos digitais e de serviço entregam licença/ativação atrelada a
     * uma conta — e a deduplicação de compra ({@see duplicates()}) só
     * funciona para usuários autenticados ({@see CartManager::ownedProductIds()}
     * devolve `[]` para convidados). Com `auto_create_user` desligado, um
     * checkout de convidado gera um pedido órfão, sem conta associada e
     * recomprável indefinidamente. Exige login nesse caso — espelha o gate
     * de assinaturas em {@see CheckoutPreparer::guardSubscription()}.
     */
    protected function guestRestricted(Collection $items, ?User $actor): ?array
    {
        $isGuest = ! $actor || $actor->isGuest();
        if (! $isGuest) return null;
        if ((bool) $this->settings->get('marketplace.auto_create_user', '0')) return null;

        $needsAccount = false;
        $check = function ($p) use (&$needsAccount) {
            if ($p && ($p->isDigital() || $p->isService())) {
                $needsAccount = true;
            }
        };
        foreach ($items as $it) {
            $check($it->product);
            if ($it->bundle) {
                foreach ($it->bundle->products as $bp) $check($bp);
            }
        }
        return $needsAccount ? ['error' => 'login_required', 'http' => 422] : null;
    }

    protected function privateAccess(Collection $items, ?User $actor): ?array
    {
        $isAdmin = $actor && ! $actor->isGuest() && $actor->isAdmin();
        if ($isAdmin) return null;

        $blocked = [];
        $check = function ($p) use (&$blocked, $actor) {
            if (! $p || ! $p->isPrivate()) return;
            if (! $this->ownership->canView($actor, $p)) {
                $blocked[] = $p->name;
            }
        };
        foreach ($items as $it) {
            $check($it->product);
            if ($it->bundle) {
                foreach ($it->bundle->products as $bp) $check($bp);
            }
        }
        return $blocked ? ['error' => 'private_no_access', 'products' => array_values(array_unique($blocked))] : null;
    }

    /**
     * Bloqueia produtos de cobrança recorrente (assinatura) quando o recurso
     * de assinaturas está desligado no admin. Produtos one_time seguem livres.
     * Backstop server-side: a página /plans e a vitrine já escondem recorrentes
     * nesse estado, mas o gate garante que um POST direto não crie a assinatura.
     */
    protected function subscriptionsDisabled(Collection $items): ?array
    {
        if ((bool) $this->settings->get('marketplace.subscriptions_enabled', '1')) {
            return null;
        }

        $names = [];
        $check = function ($p) use (&$names) {
            if ($p && $p->isSubscription()) {
                $names[] = $p->name;
            }
        };
        foreach ($items as $it) {
            $check($it->product);
            if ($it->bundle) {
                foreach ($it->bundle->products as $bp) $check($bp);
            }
        }
        return $names ? ['error' => 'subscriptions_disabled', 'products' => array_values(array_unique($names))] : null;
    }

    protected function typeDisabled(Collection $items): ?array
    {
        $physical = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digital  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $pool     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $course   = (bool) $this->settings->get('marketplace.course_enabled',   '1');

        $names = [];
        $check = function ($p) use (&$names, $physical, $digital, $pool, $course) {
            if (! $p) return;
            if ($p->type === 'physical' && ! $physical) {
                $names[] = $p->name;
            } elseif ($p->type === 'digital') {
                $isPool = (bool) $p->unique_per_buyer;
                if ($isPool && ! $pool)        $names[] = $p->name;
                if (! $isPool && ! $digital)   $names[] = $p->name;
            } elseif ($p->type === 'course' && ! $course) {
                $names[] = $p->name;
            }
        };
        foreach ($items as $it) {
            $check($it->product);
            if ($it->bundle) {
                foreach ($it->bundle->products as $bp) $check($bp);
            }
        }
        return $names ? ['error' => 'type_disabled', 'products' => array_values(array_unique($names))] : null;
    }

    protected function duplicates(ServerRequestInterface $request, Collection $items): ?array
    {
        // Coleta todos os produtos do carrinho (inclusive os de bundle) e
        // resolve a posse em ≤2 queries via CartManager::ownedProductIds(),
        // em vez de uma query `exists()` por produto.
        $products = [];
        foreach ($items as $it) {
            if ($it->product) {
                $products[] = $it->product;
            }
            if ($it->bundle) {
                foreach ($it->bundle->products as $bp) {
                    $products[] = $bp;
                }
            }
        }
        $owned = $this->cart->ownedProductIds($request, $products);

        $dup = [];
        foreach ($items as $it) {
            if ($it->product && isset($owned[$it->product->id])) {
                $dup[] = $it->product->name;
            } elseif ($it->bundle) {
                foreach ($it->bundle->products as $bp) {
                    if (isset($owned[$bp->id])) {
                        $dup[] = $bp->name . ' (' . $it->bundle->name . ')';
                    }
                }
            }
        }
        return $dup ? ['error' => 'already_owned', 'duplicates' => $dup] : null;
    }

    protected function poolStock(Collection $items): ?array
    {
        $need = [];
        foreach ($items as $it) {
            if ($it->product && $it->product->isUniquePerBuyer()) {
                $need[$it->product->id] = ($need[$it->product->id] ?? 0) + (int) $it->quantity;
            }
        }

        $oversold = [];
        foreach ($need as $pid => $required) {
            $product = $items->firstWhere('product.id', $pid)?->product;
            if (! $product) continue;
            $available = $this->resolvePoolAvailable($product);
            if ($available < $required) {
                $oversold[] = [
                    'product'   => $product->name,
                    'requested' => $required,
                    'available' => $available,
                ];
            }
        }
        return $oversold ? ['error' => 'pool_insufficient', 'oversold' => $oversold, 'http' => 409] : null;
    }

    /**
     * Lê `pool_available` eager-loaded por {@see CartManager::items()} via
     * `withCount`; cai para `availableAssetsCount()` quando o caller não
     * passou pelo cart (e portanto não trouxe o atributo).
     */
    protected function resolvePoolAvailable(\Ramon\Marketplace\Product $product): int
    {
        return isset($product->pool_available)
            ? (int) $product->pool_available
            : $product->availableAssetsCount();
    }

    protected function actorOf(ServerRequestInterface $request): ?User
    {
        try {
            return RequestUtil::getActor($request);
        } catch (\Throwable) {
            return null;
        }
    }
}
