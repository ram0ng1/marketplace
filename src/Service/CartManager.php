<?php

namespace Ramon\Marketplace\Service;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Bundle;
use Ramon\Marketplace\CartItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Cart\CartOwnershipChecker;
use Ramon\Marketplace\Service\Cart\CartScopeResolver;
use Ramon\Marketplace\Service\Cart\CartTotalsCalculator;

/**
 * Itens do carrinho: leitura e CRUD de linhas (produto ou bundle). O que não é
 * linha de carrinho fica em colaboradores de `Service\Cart\`:
 *
 *   - {@see CartScopeResolver}    — de quem é o carrinho (usuário ou session_key)
 *   - {@see CartOwnershipChecker} — o ator já possui o produto?
 *   - {@see CartTotalsCalculator} — subtotal, frete, desconto e fee do Stripe
 */
class CartManager
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected ProductOwnership $ownership,
        protected CartScopeResolver $scopes,
        protected CartOwnershipChecker $owned,
        protected CartTotalsCalculator $calculator,
    ) {
    }

    /**
     * @return array{user_id: ?int, session_key: ?string}
     */
    public function getScopeForSave(ServerRequestInterface $request): array
    {
        return $this->scopes->resolve($request);
    }

    /**
     * Pré-carrega `pool_available` no produto via `withCount` para que o
     * controller de leitura do carrinho consiga renderizar a disponibilidade
     * sem disparar uma query COUNT por item.
     */
    public function items(ServerRequestInterface $request)
    {
        $q = CartItem::with([
            'product.category',
            'product' => fn ($r) => $r->withCount([
                'digitalAssets as pool_available' => fn ($d) => $d->whereNull('claimed_by_order_item_id'),
            ]),
            'bundle.products',
        ]);
        return $this->scopes->constrain($q, $request)->get();
    }

    /**
     * Adiciona um bundle ao carrinho como linha única. O preço fixo do bundle
     * é rateado entre os produtos filhos no momento do checkout.
     */
    public function addBundle(ServerRequestInterface $request, int $bundleId, int $qty = 1): CartItem
    {
        $bundle = Bundle::with('products')->findOrFail($bundleId);
        $this->assertBundleSellable($bundle);

        $products = $bundle->products;
        $owned = $this->ownedProductIds($request, $products);
        foreach ($products as $bp) {
            if (isset($owned[$bp->id])) {
                throw new \RuntimeException('bundle_already_owns:'.$bp->name);
            }
        }

        $item = $this->scopes
            ->constrain(CartItem::whereNull('product_id')->where('bundle_id', $bundleId), $request)
            ->first();

        if ($item) {
            $item->quantity = min(99, $item->quantity + $qty);
            $item->save();
            return $item;
        }

        $s = $this->scopes->resolve($request);
        return CartItem::create([
            'user_id'     => $s['user_id'],
            'session_key' => $s['session_key'],
            'product_id'  => null,
            'bundle_id'   => $bundleId,
            'quantity'    => max(1, $qty),
        ]);
    }

    public function add(ServerRequestInterface $request, int $productId, int $qty = 1, ?string $cycle = null, ?string $licenseType = null): CartItem
    {
        $product = Product::findOrFail($productId);
        $this->assertProductSellable($request, $product, $qty);

        if ($this->ownsProduct($request, $product)) {
            throw new \RuntimeException('already_owned');
        }

        // Em dual-billing o ciclo fica explícito no item: o escolhido pelo
        // cliente ou, sem escolha, o billing_cycle do produto (produto anual
        // adicionado sem ciclo continua anual no checkout/Stripe).
        $effectiveCycle = $product->hasDualBilling()
            ? $product->resolveCycle($cycle)
            : null;

        $effectiveLicense = ($product->hasExtendedLicense() && $licenseType === 'extended')
            ? 'extended'
            : null;

        $s = $this->scopes->resolve($request);

        return CartItem::query()->getConnection()->transaction(function () use ($request, $s, $product, $productId, $qty, $effectiveCycle, $effectiveLicense): CartItem {
            $q = $this->scopes->constrain(CartItem::where('product_id', $productId), $request);
            if ($effectiveCycle === null) {
                $q->whereNull('selected_cycle');
            } else {
                $q->where('selected_cycle', $effectiveCycle);
            }
            if ($effectiveLicense === null) {
                $q->whereNull('license_type');
            } else {
                $q->where('license_type', $effectiveLicense);
            }
            $q->lockForUpdate();
            $item = $q->first();

            if ($item) {
                $item->quantity = min(
                    $product->isPhysical() ? $product->stock : 999,
                    $item->quantity + $qty
                );
                $item->save();
            } else {
                $item = CartItem::create([
                    'user_id'        => $s['user_id'],
                    'session_key'    => $s['session_key'],
                    'product_id'     => $productId,
                    'quantity'       => min($product->isPhysical() ? $product->stock : 999, $qty),
                    'selected_cycle' => $effectiveCycle,
                    'license_type'   => $effectiveLicense,
                ]);
            }
            return $item;
        });
    }

    public function update(ServerRequestInterface $request, int $itemId, int $qty): CartItem
    {
        $item = $this->findOwnedItem($request, $itemId);
        $qty  = max(1, $qty);

        $product = $item->product;
        if ($product && $product->isPhysical()) {
            $qty = min($qty, max(1, (int) $product->stock));
        } elseif ($product && $product->isUniquePerBuyer()) {
            $available = $product->availableAssetsCount();
            if ($qty > $available) {
                throw new \RuntimeException('out_of_stock');
            }
        } else {
            // Digital/service/subscription (e itens de bundle sem product): sem
            // estoque para limitar, então um teto fixo (igual ao branch de merge
            // do add) evita pedido lixo e overflow no unit_amount * quantity do
            // Stripe.
            $qty = min($qty, 999);
        }

        $item->quantity = $qty;
        $item->save();
        return $item;
    }

    public function remove(ServerRequestInterface $request, int $itemId): void
    {
        $this->findOwnedItem($request, $itemId)->delete();
    }

    public function clear(ServerRequestInterface $request): void
    {
        $this->scopes->constrain(CartItem::query(), $request)->delete();
    }

    /**
     * Indica se o ator já possui o produto. Físicos e pool são sempre
     * re-compráveis; guests nunca possuem nada.
     */
    public function ownsProduct(ServerRequestInterface $request, Product $product): bool
    {
        return isset($this->ownedProductIds($request, [$product])[$product->id]);
    }

    /**
     * Versão batched de {@see ownsProduct()} — mesma semântica, sem N+1
     * ({@see CartOwnershipChecker::ownedProductIds()}).
     *
     * @param  iterable<?Product> $products
     * @return array<int,true>    mapa [product_id => true] dos já possuídos
     */
    public function ownedProductIds(ServerRequestInterface $request, iterable $products): array
    {
        return $this->owned->ownedProductIds(RequestUtil::getActor($request), $products);
    }

    /**
     * @param \Illuminate\Support\Collection<int, CartItem>|null $items itens já carregados
     *        neste request (evita recarregar o carrinho com todos os eager loads)
     */
    public function totals(ServerRequestInterface $request, $items = null): array
    {
        return $this->totalsWith($request, 0.0, $items);
    }

    /**
     * Totals já com o desconto do carrinho aplicado. A fee do Stripe incide
     * sobre o líquido (subtotal - desconto + frete).
     *
     * @param \Illuminate\Support\Collection<int, CartItem>|null $items
     */
    public function totalsWith(ServerRequestInterface $request, float $discount = 0.0, $items = null): array
    {
        return $this->calculator->calculate($items ?? $this->items($request), $discount);
    }

    /**
     * Recusa bundle inativo, vazio ou com produto filho indisponível / de um
     * tipo desligado nas configurações. O código de erro carrega o nome do
     * produto que barrou.
     */
    protected function assertBundleSellable(Bundle $bundle): void
    {
        if (!$bundle->active) {
            throw new \RuntimeException('bundle_inactive');
        }
        $products = $bundle->products;
        if ($products->isEmpty()) {
            throw new \RuntimeException('bundle_empty');
        }

        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled', '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled', '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');
        foreach ($products as $bp) {
            if (!$bp->active) {
                throw new \RuntimeException('bundle_product_inactive:'.$bp->name);
            }
            if ($bp->isPhysical() && !$physicalEnabled) {
                throw new \RuntimeException('bundle_physical_disabled:'.$bp->name);
            }
            if ($bp->isDigital()) {
                $isPool = (bool) $bp->isUniquePerBuyer();
                if ($isPool && !$poolEnabled) {
                    throw new \RuntimeException('bundle_pool_disabled:'.$bp->name);
                }
                if (!$isPool && !$digitalEnabled) {
                    throw new \RuntimeException('bundle_digital_disabled:'.$bp->name);
                }
                if ($bp->isComposer() && !$composerEnabled) {
                    throw new \RuntimeException('bundle_composer_disabled:'.$bp->name);
                }
            }
        }
    }

    /**
     * Recusa produto inativo, privado sem acesso, de um tipo desligado nas
     * configurações ou sem estoque/pool para a quantidade pedida (somada ao
     * que o carrinho já tem, no caso do pool).
     */
    protected function assertProductSellable(ServerRequestInterface $request, Product $product, int $qty): void
    {
        if (!$product->active) {
            throw new \RuntimeException('product_unavailable');
        }
        if ($product->isPrivate()) {
            $actor = RequestUtil::getActor($request);
            $isAdmin = $actor && !$actor->isGuest() && $actor->isAdmin();
            if (!$isAdmin && !$this->ownership->canView($actor, $product)) {
                throw new \RuntimeException('product_unavailable');
            }
        }
        if ($product->isPhysical() && !(bool) $this->settings->get('marketplace.physical_enabled', '1')) {
            throw new \RuntimeException('physical_disabled');
        }
        if ($product->isDigital()) {
            $isPool = (bool) $product->isUniquePerBuyer();
            if ($isPool && !(bool) $this->settings->get('marketplace.pool_enabled', '1')) {
                throw new \RuntimeException('pool_disabled');
            }
            if (!$isPool && !(bool) $this->settings->get('marketplace.digital_enabled', '1')) {
                throw new \RuntimeException('digital_disabled');
            }
            if ($product->isComposer() && !(bool) $this->settings->get('marketplace.composer_enabled', '1')) {
                throw new \RuntimeException('composer_disabled');
            }
        }
        if ($product->isPhysical() && $product->stock < $qty) {
            throw new \RuntimeException('insufficient_stock');
        }
        if ($product->isUniquePerBuyer()) {
            $alreadyInCart = $this->cartQuantity($request, $product->id);
            if ($product->availableAssetsCount() < ($alreadyInCart + $qty)) {
                throw new \RuntimeException('out_of_stock');
            }
        }
    }

    protected function cartQuantity(ServerRequestInterface $request, int $productId): int
    {
        return (int) $this->scopes
            ->constrain(CartItem::where('product_id', $productId), $request)
            ->sum('quantity');
    }

    protected function findOwnedItem(ServerRequestInterface $request, int $itemId): CartItem
    {
        $item = $this->scopes->constrain(CartItem::where('id', $itemId), $request)->first();
        if (!$item) {
            throw new \RuntimeException('cart_item_not_found');
        }
        return $item;
    }
}
