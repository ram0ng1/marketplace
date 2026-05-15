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
    ) {}

    protected function scope(ServerRequestInterface $request): array
    {
        try {
            $actor = RequestUtil::getActor($request);
        } catch (\Throwable) {
            $actor = null;
        }
        if ($actor instanceof User && $actor->exists && ! $actor->isGuest()) {
            return ['user_id' => $actor->id, 'session_key' => null];
        }
        $sessionKey = $request->getCookieParams()['marketplace_cart'] ?? null;
        if (! $sessionKey) {
            $sessionKey = bin2hex(random_bytes(16));
        }
        return ['user_id' => null, 'session_key' => $sessionKey];
    }

    public function getScopeForSave(ServerRequestInterface $request): array
    {
        return $this->scope($request);
    }

    public function items(ServerRequestInterface $request)
    {
        $s = $this->scope($request);
        $q = CartItem::with('product.category', 'bundle.products');
        if ($s['user_id']) {
            $q->where('user_id', $s['user_id']);
        } else {
            $q->where('session_key', $s['session_key']);
        }
        return $q->get();
    }

    /**
     * Adiciona um BUNDLE ao carrinho como linha única (product_id=null).
     * O preço do bundle é fixo e independente da soma dos produtos.
     * No checkout, a linha é expandida em N OrderItems (um por produto
     * do bundle) com preços rateados proporcionalmente ao bundle.price.
     */
    public function addBundle(ServerRequestInterface $request, int $bundleId, int $qty = 1): CartItem
    {
        $bundle = Bundle::with('products')->findOrFail($bundleId);
        if (! $bundle->active) {
            throw new \RuntimeException('bundle_inactive');
        }
        if ($bundle->products->isEmpty()) {
            throw new \RuntimeException('bundle_empty');
        }

        // Mesma checagem do single product add: se algum item do bundle
        // tem tipo desabilitado pelo admin (físico/digital/pool), o bundle
        // inteiro não pode ser comprado — checkout não conseguiria finalizar.
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');
        foreach ($bundle->products as $bp) {
            if (! $bp->active) {
                throw new \RuntimeException('bundle_product_inactive:' . $bp->name);
            }
            if ($bp->isPhysical() && ! $physicalEnabled) {
                throw new \RuntimeException('bundle_physical_disabled:' . $bp->name);
            }
            if ($bp->isDigital()) {
                $isPool = (bool) $bp->isUniquePerBuyer();
                if ($isPool && ! $poolEnabled) {
                    throw new \RuntimeException('bundle_pool_disabled:' . $bp->name);
                }
                if (! $isPool && ! $digitalEnabled) {
                    throw new \RuntimeException('bundle_digital_disabled:' . $bp->name);
                }
                if ($bp->isComposer() && ! $composerEnabled) {
                    throw new \RuntimeException('bundle_composer_disabled:' . $bp->name);
                }
            }
        }

        // Anti-duplicação: se QUALQUER produto do bundle já é possuído
        // pelo cliente, recusa o bundle inteiro. Bundle parcial não faz
        // sentido (preço rateado, sem como "pular" um item).
        foreach ($bundle->products as $bp) {
            if ($this->ownsProduct($request, $bp)) {
                throw new \RuntimeException('bundle_already_owns:' . $bp->name);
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

    public function add(ServerRequestInterface $request, int $productId, int $qty = 1, ?string $cycle = null): CartItem
    {
        $product = Product::findOrFail($productId);
        if (! $product->active) {
            throw new \RuntimeException('Produto indisponível');
        }
        // Produto privado: só visível pra quem já tem grant/compra (ou admin).
        // Se chegou no add sem ter, retornamos a mesma mensagem de "indisponível"
        // pra não vazar diferença entre "produto não existe" e "existe mas privado".
        // Usa ProductOwnership (e não ownsProduct) pra evitar early return de
        // physical/pool — produto privado pode ser de qualquer tipo.
        if ($product->isPrivate()) {
            $actor = RequestUtil::getActor($request);
            $isAdmin = $actor && ! $actor->isGuest() && $actor->isAdmin();
            if (! $isAdmin && ! $this->ownership->canView($actor, $product)) {
                throw new \RuntimeException('Produto indisponível');
            }
        }
        if ($product->isPhysical() && ! (bool) $this->settings->get('marketplace.physical_enabled', '1')) {
            throw new \RuntimeException('Venda de produtos físicos desabilitada');
        }
        if ($product->isDigital()) {
            $isPool = (bool) $product->isUniquePerBuyer();
            if ($isPool && ! (bool) $this->settings->get('marketplace.pool_enabled', '1')) {
                throw new \RuntimeException('Venda de tickets do pool desabilitada');
            }
            if (! $isPool && ! (bool) $this->settings->get('marketplace.digital_enabled', '1')) {
                throw new \RuntimeException('Venda de produtos digitais desabilitada');
            }
            // Composer é subtipo de digital (com package_name). Tem toggle
            // próprio: pode estar OFF mesmo com digital ON. Avalia depois
            // do digital_enabled pra mensagem específica fazer sentido.
            if ($product->isComposer() && ! (bool) $this->settings->get('marketplace.composer_enabled', '1')) {
                throw new \RuntimeException('Venda de pacotes Composer desabilitada');
            }
        }
        if ($product->isPhysical() && $product->stock < $qty) {
            throw new \RuntimeException('Estoque insuficiente');
        }
        // Pool unique_per_buyer — leva em conta o que já tem no carrinho
        // do cliente pra esse mesmo produto, pra não passar do disponível.
        if ($product->isUniquePerBuyer()) {
            $alreadyInCart = (int) $this->cartQuantity($request, $product->id);
            if ($product->availableAssetsCount() < ($alreadyInCart + $qty)) {
                throw new \RuntimeException('out_of_stock');
            }
        }

        // ── Anti-duplicação ──────────────────────────────────────────────
        // Cliente logado já tem esse produto? Bloqueia desde aqui (não deixa
        // nem entrar no carrinho). Cobre tanto Stripe quanto pedidos grátis,
        // que pulam Stripe direto pra Order paid.
        // Subscription: ativa OU em graça (still vigente, mesmo cancelando).
        // One-time digital/service: OrderItem pago e não-revogado.
        // Físico fica fora — re-comprável por design.
        if ($this->ownsProduct($request, $product)) {
            throw new \RuntimeException('already_owned');
        }

        // Resolve o ciclo efetivo: só vale se o produto suporta dual.
        // Senão, NULL (= usa billing_cycle do produto no checkout).
        $effectiveCycle = ($product->hasDualBilling() && in_array($cycle, ['monthly', 'yearly'], true))
            ? $cycle
            : null;

        $s = $this->scope($request);

        // Transação com lockForUpdate previne race de double-click "Adicionar":
        // sem o lock, dois requests concorrentes ambos SELECT (achando null)
        // e ambos INSERT criam duas rows pro mesmo (user, product, cycle).
        // O lock serializa, segundo request vê o resultado do primeiro e
        // cai no path de increment.
        $db = resolve(\Illuminate\Database\ConnectionInterface::class);
        return $db->transaction(function () use ($s, $product, $productId, $qty, $effectiveCycle) {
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
                    'quantity'       => $qty,
                    'selected_cycle' => $effectiveCycle,
                ]);
            }
            return $item;
        });
    }

    public function update(ServerRequestInterface $request, int $itemId, int $qty): CartItem
    {
        $item = $this->findOwnedItem($request, $itemId);
        $qty  = max(1, $qty);

        // Caps aplicáveis: estoque físico e pool unique_per_buyer.
        if ($item->product) {
            if ($item->product->isPhysical()) {
                $qty = min($qty, max(1, (int) $item->product->stock));
            } elseif ($item->product->isUniquePerBuyer()) {
                $available = $item->product->availableAssetsCount();
                if ($qty > $available) {
                    throw new \RuntimeException('out_of_stock');
                }
            }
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
     * Cliente já possui este produto (anti-duplicação)?
     *  - Subscription: status ativo/graça e não revogada → true.
     *  - One-time digital/service: OrderItem em order paga e não-revogado → true.
     *  - Physical: sempre re-comprável → false.
     *  - Guest (sem user_id): false (não tem como saber até logar).
     */
    public function ownsProduct(ServerRequestInterface $request, Product $product): bool
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) return false;
        if ($product->isPhysical()) return false;
        // Pool unique_per_buyer (ingressos, códigos serial) — re-comprável
        // por design: cada compra entrega um arquivo NOVO do pool. Bloquear
        // recompra aqui transformaria o produto em "1 por cliente" — o que
        // contradiz o caso de uso (cliente quer comprar 5 ingressos).
        if ($product->isUniquePerBuyer()) return false;

        if ($product->isSubscription()) {
            return Subscription::query()
                ->where('user_id', $actor->id)
                ->where('product_id', $product->id)
                ->whereNull('license_revoked_at')
                ->whereIn('status', [
                    ...Subscription::ACTIVE_STATUSES,
                    ...Subscription::GRACE_STATUSES,
                ])
                ->exists();
        }

        return OrderItem::query()
            ->where('product_id', $product->id)
            ->whereIn('product_type', ['digital', 'service'])
            ->whereNull('license_revoked_at')
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid'))
            ->exists();
    }

    /**
     * Quantidade total já no carrinho pra um produto específico (somando
     * todas as linhas — vários ciclos contam como linhas separadas).
     */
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
        if (! $item) {
            throw new \RuntimeException('Item não encontrado no carrinho');
        }
        return $item;
    }

    public function totals(ServerRequestInterface $request): array
    {
        return $this->totalsWith($request, 0.0);
    }

    /**
     * Calcula totals com um desconto opcional já aplicado (cupom). Útil
     * pro CreateCheckoutController, que precisa repassar a fee Stripe
     * SOBRE o total já descontado (não sobre o subtotal cheio).
     */
    public function totalsWith(ServerRequestInterface $request, float $discount = 0.0): array
    {
        $items = $this->items($request);
        $subtotal = 0.0;
        $shipping = 0.0;
        $hasPhysical = false;

        foreach ($items as $it) {
            if ($it->bundle_id && $it->bundle) {
                $subtotal += (float) $it->bundle->price * $it->quantity;
                continue;
            }
            if (! $it->product) continue;
            // Respeita o ciclo escolhido em produtos com dual-billing
            // (mensal × anual). priceFor() devolve price ou price_yearly
            // conforme selected_cycle; pra produtos sem dual sempre price.
            $subtotal += (float) $it->product->priceFor($it->selected_cycle) * $it->quantity;
            if ($it->product->isPhysical()) {
                $hasPhysical = true;
                $shipping += (float) $it->product->shipping_cost * $it->quantity;
            }
        }

        $freeOver = (float) $this->settings->get('marketplace.free_shipping_over', 0);
        if ($hasPhysical && $freeOver > 0 && $subtotal >= $freeOver) {
            $shipping = 0.0;
        }
        if (! $hasPhysical) {
            $shipping = 0.0;
        }

        // ── Fee do Stripe repassada ao cliente (opcional) ─────────────
        // Aplicada sobre (subtotal - desconto + shipping). A fórmula
        // padrão do Stripe é price * (1 + fee%) + fixed; porém o que o
        // usuário paga deve cobrir a taxa de forma que o vendedor receba
        // o valor original. Solucionamos: target = subtotal - desconto +
        // shipping; fee é calculada pra compensar exatamente — formula
        // gross-up:  fee = (target + fixed) / (1 - %) - target.
        $netBefore = max(0.0, $subtotal - $discount + $shipping);
        $stripeFee = 0.0;
        if ((bool) $this->settings->get('marketplace.stripe_fee_passthrough', false)
            && (bool) $this->settings->get('marketplace.stripe_enabled', false)
            && $netBefore > 0) {
            $pct   = (float) $this->settings->get('marketplace.stripe_fee_percent', 3.99) / 100;
            $fixed = (float) $this->settings->get('marketplace.stripe_fee_fixed', 0.40);
            // Gross-up: o cliente paga a fee, vendedor recebe netBefore inteiro.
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
