<?php

namespace Ramon\Marketplace\Service;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Bundle;
use Ramon\Marketplace\CartItem;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Subscription;

class CartManager
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected ProductOwnership $ownership,
    ) {
    }

    /**
     * Memoiza o scope por request. Sem isso, `scope()` gera `random_bytes(16)`
     * em cada chamada quando o cliente é guest sem cookie — e como o handler
     * de add chama scope() três vezes (controller, add(), totals()), o item
     * acaba persistido em uma session_key e os totals/items leem outra,
     * resultando em row órfã + resposta inconsistente (id phantom + count=0).
     *
     * @var array<int, array{user_id: ?int, session_key: ?string}>
     */
    protected array $scopeCache = [];

    protected function scope(ServerRequestInterface $request): array
    {
        $key = spl_object_id($request);
        if (isset($this->scopeCache[$key])) {
            return $this->scopeCache[$key];
        }

        try {
            $actor = RequestUtil::getActor($request);
        } catch (\Throwable) {
            $actor = null;
        }
        if ($actor instanceof User && $actor->exists && !$actor->isGuest()) {
            return $this->scopeCache[$key] = ['user_id' => $actor->id, 'session_key' => null];
        }
        $sessionKey = $request->getCookieParams()['marketplace_cart'] ?? null;
        if (!$sessionKey) {
            $sessionKey = bin2hex(random_bytes(16));
        }
        return $this->scopeCache[$key] = ['user_id' => null, 'session_key' => $sessionKey];
    }

    public function getScopeForSave(ServerRequestInterface $request): array
    {
        return $this->scope($request);
    }

    /**
     * Pré-carrega `pool_available` no produto via `withCount` para que o
     * controller de leitura do carrinho consiga renderizar a disponibilidade
     * sem disparar uma query COUNT por item.
     */
    public function items(ServerRequestInterface $request)
    {
        $s = $this->scope($request);
        $q = CartItem::with([
            'product.category',
            'product' => fn ($r) => $r->withCount([
                'digitalAssets as pool_available' => fn ($d) => $d->whereNull('claimed_by_order_item_id'),
            ]),
            'bundle.products',
        ]);
        if ($s['user_id']) {
            $q->where('user_id', $s['user_id']);
        } else {
            $q->where('session_key', $s['session_key']);
        }
        return $q->get();
    }

    /**
     * Adiciona um bundle ao carrinho como linha única. O preço fixo do bundle
     * é rateado entre os produtos filhos no momento do checkout.
     */
    public function addBundle(ServerRequestInterface $request, int $bundleId, int $qty = 1): CartItem
    {
        $bundle = Bundle::with('products')->findOrFail($bundleId);
        if (!$bundle->active) {
            throw new \RuntimeException('bundle_inactive');
        }
        if ($bundle->products->isEmpty()) {
            throw new \RuntimeException('bundle_empty');
        }

        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled', '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled', '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');
        foreach ($bundle->products as $bp) {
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

        foreach ($bundle->products as $bp) {
            if ($this->ownsProduct($request, $bp)) {
                throw new \RuntimeException('bundle_already_owns:'.$bp->name);
            }
        }

        $s = $this->scope($request);
        $item = CartItem::whereNull('product_id')->where('bundle_id', $bundleId);
        if ($s['user_id']) {
            $item->where('user_id', $s['user_id']);
        } else {
            $item->where('session_key', $s['session_key']);
        }
        $item = $item->first();

        if ($item) {
            $item->quantity = min(99, $item->quantity + $qty);
            $item->save();
        } else {
            $item = CartItem::create([
                'user_id'     => $s['user_id'],
                'session_key' => $s['session_key'],
                'product_id'  => null,
                'bundle_id'   => $bundleId,
                'quantity'    => max(1, $qty),
            ]);
        }
        return $item;
    }

    public function add(ServerRequestInterface $request, int $productId, int $qty = 1, ?string $cycle = null, ?string $licenseType = null): CartItem
    {
        $product = Product::findOrFail($productId);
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
            $alreadyInCart = (int) $this->cartQuantity($request, $product->id);
            if ($product->availableAssetsCount() < ($alreadyInCart + $qty)) {
                throw new \RuntimeException('out_of_stock');
            }
        }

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

        $s = $this->scope($request);

        return CartItem::query()->getConnection()->transaction(function () use ($s, $product, $productId, $qty, $effectiveCycle, $effectiveLicense): CartItem {
            $q = CartItem::where('product_id', $productId);
            if ($s['user_id']) {
                $q->where('user_id', $s['user_id']);
            } else {
                $q->where('session_key', $s['session_key']);
            }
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
            $item = $q->lockForUpdate()->first();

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
        $s = $this->scope($request);
        $q = CartItem::query();
        if ($s['user_id']) {
            $q->where('user_id', $s['user_id']);
        } else {
            $q->where('session_key', $s['session_key']);
        }
        $q->delete();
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
     * Versão batched de {@see ownsProduct()} — mesma semântica, sem N+1.
     * Físicos e pool são sempre re-compráveis; produtos de assinatura
     * contam apenas com assinatura ativa/grace; digitais/serviços one-time
     * contam com order item pago. Resolve o lote inteiro em ≤2 queries.
     *
     * @param  iterable<?Product> $products
     * @return array<int,true>    mapa [product_id => true] dos já possuídos
     */
    public function ownedProductIds(ServerRequestInterface $request, iterable $products): array
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            return [];
        }

        $subProductIds  = [];
        $itemProductIds = [];
        foreach ($products as $product) {
            if (! $product || $product->isPhysical() || $product->isUniquePerBuyer()) {
                continue;
            }
            if ($product->isSubscription()) {
                $subProductIds[$product->id] = true;
            } else {
                $itemProductIds[$product->id] = true;
            }
        }

        $owned = [];

        if ($subProductIds) {
            $rows = Subscription::query()
                ->where('user_id', $actor->id)
                ->whereIn('product_id', array_keys($subProductIds))
                ->whereNull('license_revoked_at')
                ->whereIn('status', [
                    ...Subscription::ACTIVE_STATUSES,
                    ...Subscription::GRACE_STATUSES,
                ])
                ->pluck('product_id');
            foreach ($rows as $pid) {
                $owned[(int) $pid] = true;
            }
        }

        if ($itemProductIds) {
            $rows = OrderItem::query()
                ->whereIn('product_id', array_keys($itemProductIds))
                ->whereIn('product_type', ['digital', 'service'])
                ->whereNull('license_revoked_at')
                ->whereHas('order', fn ($q) => $q
                    ->where('user_id', $actor->id)
                    ->where('payment_status', 'paid'))
                ->pluck('product_id');
            foreach ($rows as $pid) {
                $owned[(int) $pid] = true;
            }
        }

        return $owned;
    }

    protected function cartQuantity(ServerRequestInterface $request, int $productId): int
    {
        $s = $this->scope($request);
        $q = CartItem::where('product_id', $productId);
        if ($s['user_id']) {
            $q->where('user_id', $s['user_id']);
        } else {
            $q->where('session_key', $s['session_key']);
        }
        return (int) $q->sum('quantity');
    }

    protected function findOwnedItem(ServerRequestInterface $request, int $itemId): CartItem
    {
        $s = $this->scope($request);
        $q = CartItem::where('id', $itemId);
        if ($s['user_id']) {
            $q->where('user_id', $s['user_id']);
        } else {
            $q->where('session_key', $s['session_key']);
        }
        $item = $q->first();
        if (!$item) {
            throw new \RuntimeException('cart_item_not_found');
        }
        return $item;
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
        $items ??= $this->items($request);
        $subtotal = 0.0;
        $shipping = 0.0;
        $hasPhysical = false;

        foreach ($items as $it) {
            if ($it->bundle_id && $it->bundle) {
                $subtotal += (float) $it->bundle->price * $it->quantity;
                continue;
            }
            if (!$it->product) {
                continue;
            }
            $subtotal += (float) $it->product->priceForLicense($it->selected_cycle, $it->license_type) * $it->quantity;
            if ($it->product->isPhysical()) {
                $hasPhysical = true;
                $shipping += (float) $it->product->shipping_cost * $it->quantity;
            }
        }

        $freeOver = (float) $this->settings->get('marketplace.free_shipping_over', 0);
        if ($hasPhysical && $freeOver > 0 && $subtotal >= $freeOver) {
            $shipping = 0.0;
        }
        if (!$hasPhysical) {
            $shipping = 0.0;
        }

        $netBefore = max(0.0, $subtotal - $discount + $shipping);
        $stripeFee = 0.0;
        if ((bool) $this->settings->get('marketplace.stripe_fee_passthrough', false)
            && (bool) $this->settings->get('marketplace.stripe_enabled', false)
            && $netBefore > 0) {
            $pct   = (float) $this->settings->get('marketplace.stripe_fee_percent', 3.99) / 100;
            $fixed = (float) $this->settings->get('marketplace.stripe_fee_fixed', 0.40);
            if ($pct > 0 && $pct < 1) {
                $stripeFee = round((($netBefore + $fixed) / (1 - $pct)) - $netBefore, 2);
            } else {
                $stripeFee = round($fixed, 2);
            }
        }

        $total = round($subtotal - $discount + $shipping + $stripeFee, 2);

        return [
            'subtotal'   => round($subtotal, 2),
            'shipping'   => round($shipping, 2),
            'discount'   => round($discount, 2),
            'stripe_fee' => round($stripeFee, 2),
            'total'      => max(0, $total),
            'count'      => $items->sum('quantity'),
        ];
    }
}
