<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Database\ConnectionInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\ActivationValue;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Service\StripeCheckout;

class CreateCheckoutController implements RequestHandlerInterface
{
    public function __construct(
        protected CartManager $cart,
        protected StripeCheckout $stripe,
        protected CurrencyFormatter $currency,
        protected SettingsRepositoryInterface $settings,
        protected CouponService $coupons,
        protected LoggerInterface $logger,
        protected ProductOwnership $ownership,
        protected ConnectionInterface $db,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $items = $this->cart->items($request);
        if ($items->isEmpty()) {
            return new JsonResponse(['error' => 'cart_empty'], 422);
        }

        // ── Privado sem acesso: produto que virou privado depois do add no
        // carrinho. Bloqueia o checkout pra não criar Order de algo que o
        // cliente perdeu visibilidade. Mensagem é genérica pra não diferenciar
        // de produto desativado (mesmo padrão do CartManager::add).
        try {
            $actor = RequestUtil::getActor($request);
        } catch (\Throwable) {
            $actor = null;
        }
        $isAdmin = $actor && ! $actor->isGuest() && $actor->isAdmin();
        $privateBlocked = [];
        $checkPrivate = function ($p) use (&$privateBlocked, $actor, $isAdmin) {
            if (! $p || ! $p->isPrivate() || $isAdmin) return;
            if (! $this->ownership->canView($actor, $p)) {
                $privateBlocked[] = $p->name;
            }
        };
        foreach ($items as $it) {
            $checkPrivate($it->product);
            if ($it->bundle) {
                $it->bundle->loadMissing('products');
                foreach ($it->bundle->products as $bp) $checkPrivate($bp);
            }
        }
        if (! empty($privateBlocked)) {
            return new JsonResponse([
                'error'    => 'private_no_access',
                'products' => array_values(array_unique($privateBlocked)),
            ], 422);
        }

        // ── Tipos desabilitados: bloqueia checkout se o carrinho contém
        // produto de tipo que admin desligou DEPOIS do add. Sem isso,
        // cliente que adicionou item antes da troca consegue burlar.
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');

        $disabledNames = [];
        $checkProduct = function ($p) use (&$disabledNames, $physicalEnabled, $digitalEnabled, $poolEnabled) {
            if (! $p) return;
            if ($p->type === 'physical' && ! $physicalEnabled) {
                $disabledNames[] = $p->name;
            } elseif ($p->type === 'digital') {
                $isPool = (bool) $p->unique_per_buyer;
                if ($isPool && ! $poolEnabled)        $disabledNames[] = $p->name;
                if (! $isPool && ! $digitalEnabled)   $disabledNames[] = $p->name;
            }
        };
        foreach ($items as $it) {
            $checkProduct($it->product);
            if ($it->bundle) {
                $it->bundle->loadMissing('products');
                foreach ($it->bundle->products as $bp) $checkProduct($bp);
            }
        }
        if (! empty($disabledNames)) {
            return new JsonResponse([
                'error'    => 'type_disabled',
                'products' => array_values(array_unique($disabledNames)),
            ], 422);
        }

        // ── Defesa final anti-duplicação ─────────────────────────────────
        // O carrinho já valida no add(), mas itens podem ter ficado de
        // sessões antigas (antes do user logar, antes da compra anterior,
        // etc.). Re-validamos aqui antes de criar Order — vale TANTO pra
        // checkout via Stripe quanto pra pedidos grátis (que pulam o
        // Stripe direto pra Order paid). Bundles: se QUALQUER produto do
        // bundle já é possuído, rejeita o bundle inteiro.
        $duplicates = [];
        foreach ($items as $it) {
            if ($it->product) {
                if ($this->cart->ownsProduct($request, $it->product)) {
                    $duplicates[] = $it->product->name;
                }
            } elseif ($it->bundle) {
                $it->bundle->loadMissing('products');
                foreach ($it->bundle->products as $bp) {
                    if ($this->cart->ownsProduct($request, $bp)) {
                        $duplicates[] = $bp->name . ' (' . $it->bundle->name . ')';
                    }
                }
            }
        }
        if (! empty($duplicates)) {
            return new JsonResponse([
                'error'      => 'already_owned',
                'duplicates' => $duplicates,
            ], 422);
        }

        // ── Pool unique_per_buyer: revalida estoque agrupando quantidades.
        // Janela: cliente adicionou 3 ingressos quando havia 3, outro
        // comprador esvaziou o pool antes dele finalizar — bloqueamos antes
        // de criar Order/Stripe Session em vez de cobrar e refundar depois.
        $needPerProduct = [];
        foreach ($items as $it) {
            if ($it->product && $it->product->isUniquePerBuyer()) {
                $needPerProduct[$it->product->id] =
                    ($needPerProduct[$it->product->id] ?? 0) + (int) $it->quantity;
            }
        }
        $oversold = [];
        foreach ($needPerProduct as $pid => $need) {
            $product = $items->firstWhere('product.id', $pid)?->product;
            if (! $product) continue;
            $available = $product->availableAssetsCount();
            if ($available < $need) {
                $oversold[] = [
                    'product'   => $product->name,
                    'requested' => $need,
                    'available' => $available,
                ];
            }
        }
        if (! empty($oversold)) {
            return new JsonResponse([
                'error'    => 'pool_insufficient',
                'oversold' => $oversold,
            ], 409);
        }

        $body = (array) $request->getParsedBody();
        $rawBilling = (array) ($body['billing'] ?? []);

        // Sanitiza campos de billing — caps de comprimento e strip de
        // CR/LF (que viram smtp-injection se o full_name/email escapar
        // pra header de email mais tarde). O sanitizer não rejeita —
        // apenas trunca e remove. Required-check vem depois.
        $billing = self::sanitizeBilling($rawBilling);

        // notes: cap em 2000 chars + strip CR/LF excessivos.
        $rawNotes = mb_substr((string) ($body['notes'] ?? ''), 0, 2000);
        $notes = preg_replace("/[\r\n]{3,}/u", "\n\n", $rawNotes) ?? $rawNotes;

        // ── Activation values (campos preenchidos pelo cliente no checkout) ──
        // Formato: [{ field_id, value }, ...]
        // Hard limits anti-abuse:
        //  - max 50 fields no payload (mais que isso é abuso, nenhum produto
        //    real precisa de 50 inputs)
        //  - max 5000 chars por value (text column ~64KB; cortamos cedo
        //    pra evitar DoS via payload gigante e poluir o DB)
        $rawActValues = array_slice((array) ($body['activation_values'] ?? []), 0, 50);
        $activationValuesByField = [];
        foreach ($rawActValues as $av) {
            $fid = (int) ($av['field_id'] ?? 0);
            if ($fid > 0) {
                $activationValuesByField[$fid] = mb_substr((string) ($av['value'] ?? ''), 0, 5000);
            }
        }

        // Validação: para todo serviço com manual_activation no carrinho,
        // exige os fields prompt_at_checkout obrigatórios.
        $serviceProductIds = $items
            ->filter(fn ($it) => $it->product?->type === 'service' && $it->product?->manual_activation)
            ->pluck('product.id')
            ->unique()
            ->values();

        $checkoutFields = $serviceProductIds->isNotEmpty()
            ? ActivationField::whereIn('product_id', $serviceProductIds)
                ->where('prompt_at_checkout', true)
                ->get()
            : collect();

        foreach ($checkoutFields as $f) {
            $val = trim((string) ($activationValuesByField[$f->id] ?? ''));
            if ($f->required && $val === '') {
                return new JsonResponse([
                    'error' => 'missing_activation_field',
                    'field' => $f->label,
                ], 422);
            }
        }

        $required = ['full_name', 'email', 'address1', 'city', 'postcode', 'country'];
        $hasPhysical = $items->contains(fn($i) => $i->product && $i->product->isPhysical());
        if ($hasPhysical) {
            foreach ($required as $f) {
                if (empty($billing[$f])) {
                    return new JsonResponse(['error' => 'missing_field', 'field' => $f], 422);
                }
            }
        } elseif (empty($billing['email'])) {
            return new JsonResponse(['error' => 'missing_field', 'field' => 'email'], 422);
        }

        // ── Cupom (opcional) ──────────────────────────────────────────
        $couponCode = strtoupper(trim((string) ($body['coupon_code'] ?? '')));
        $coupon = null;
        $discountAmount = 0.0;
        if ($couponCode !== '') {
            try {
                $coupon = $this->coupons->resolve($couponCode, ($actor && ! $actor->isGuest()) ? $actor : null);
            } catch (\DomainException $e) {
                // Erro de validação de cupom (expirado, esgotado, não aplicável) — 422
                return new JsonResponse(['error' => 'coupon_' . $e->getMessage()], 422);
            } catch (\Throwable $e) {
                // Erro inesperado (DB, conexão Stripe) — log e devolve 500 genérico
                // pra não vazar detalhes ao cliente nem misturar com erro de validação.
                $this->logger->error('[marketplace] coupon resolve failed: ' . $e->getMessage(), [
                    'code' => $couponCode,
                ]);
                return new JsonResponse(['error' => 'coupon_resolve_failed'], 500);
            }

            // Checkout-time reservation (CLAUDE.md §38.4 / F-013): garante
            // que `times_redeemed + pending < max` antes de redirecionar
            // pro Stripe. Sem isso, N checkouts paralelos passavam pela
            // validação `isValidNow()` e todos consumiam o desconto.
            if (! $this->coupons->tryReserve($coupon)) {
                return new JsonResponse(['error' => 'coupon_expired_or_exhausted'], 422);
            }

            // Usa subtotal "puro" pra calcular desconto (não inclui fees).
            $rawTotals = $this->cart->totals($request);
            $discountAmount = $coupon->calculateDiscount((float) $rawTotals['subtotal']);
        }

        // Recalcula totals incluindo desconto + fee Stripe gross-up.
        $totals = $this->cart->totalsWith($request, $discountAmount);

        // Mixed cart guard: assinatura + one-time não podem coexistir numa
        // única Stripe Checkout Session.
        $hasSubscription = $items->contains(fn ($i) => $i->product?->isSubscription());
        $hasOneTime      = $items->contains(fn ($i) => $i->product && ! $i->product->isSubscription() && ! $i->product->isFree());

        // Pedido "grátis": SEMPRE pula Stripe quando todos itens são free
        // (open source / preço 0). Para cupom 100%, só pulamos se NÃO houver
        // assinatura — assinaturas precisam de uma Stripe Subscription para
        // criar o registro local (via webhook) e renovar nos próximos ciclos.
        // O cupom no Stripe (duration=once) zera só a primeira fatura; depois
        // cobra normal. Sem isso, o pacote Composer some em /my/packages.
        $allFree = $items->every(fn($i) => $i->product && $i->product->isFree());
        $couponZeroedOneTime = $discountAmount > 0
                            && ((float) $totals['total']) <= 0
                            && ! $hasSubscription;
        $isFreeOrder = ($allFree && ((float) $totals['total']) <= 0) || $couponZeroedOneTime;
        if ($hasSubscription && $hasOneTime) {
            return new JsonResponse(['error' => 'mixed_cart'], 422);
        }
        // Cupom 100%-off em one-time exige login (CLAUDE.md §3 / F-029).
        // Sem isso, guest com cupom publicado "newsletter" cria order
        // `user_id=NULL` e baixa o asset via magic-link emailado — free
        // farming de produtos premium. `new_users_only` no resolve() não
        // protege porque ele recebe NULL pra guest.
        if ($couponZeroedOneTime && (! $actor || $actor->isGuest())) {
            return new JsonResponse(['error' => 'login_required_for_coupon'], 422);
        }
        if ($hasSubscription) {
            // Assinatura sem usuário logado só é permitida quando auto_create_user
            // está ligado — o provisioner cria a conta após o pagamento.
            // Sem isso, a Subscription local fica com user_id=null e nunca
            // aparece em /my/subscriptions.
            $autoCreate = (bool) $this->settings->get('marketplace.auto_create_user', '0');
            if ((! $actor || $actor->isGuest()) && ! $autoCreate) {
                return new JsonResponse(['error' => 'login_required_for_subscription'], 422);
            }
            // Todos os produtos precisam ter stripe_price_id no ciclo correto
            // (mensal usa stripe_price_id, anual usa stripe_price_id_yearly).
            foreach ($items as $it) {
                if (! $it->product || ! $it->product->isSubscription()) continue;
                $priceId = $it->product->stripePriceIdFor($it->selected_cycle);
                if (! $priceId) {
                    return new JsonResponse([
                        'error' => 'missing_stripe_price',
                        'product' => $it->product->name,
                        'cycle'   => $it->selected_cycle ?? $it->product->billing_cycle,
                    ], 422);
                }
            }
        }
        // Atomicidade: Order + OrderItems + decrement stock + ActivationValues
        // numa transação única. Falha em qualquer ponto → rollback total
        // (sem ordem órfã, sem itens partidos, sem stock decremented à toa).
        try {
            $order = $this->db->transaction(function () use (
                $items, $billing, $notes, $totals, $coupon, $discountAmount,
                $checkoutFields, $activationValuesByField, $actor
            ) {
                $order = Order::create([
                    'user_id'        => ($actor && ! $actor->isGuest()) ? $actor->id : null,
                    'reference'      => Order::generateReference(),
                    'full_name'      => $billing['full_name'] ?? null,
                    'email'          => $billing['email']     ?? ($actor->email ?? null),
                    'phone'          => $billing['phone']     ?? null,
                    'address1'       => $billing['address1']  ?? null,
                    'address2'       => $billing['address2']  ?? null,
                    'city'           => $billing['city']      ?? null,
                    'postcode'       => $billing['postcode']  ?? null,
                    'country'        => $billing['country']   ?? null,
                    'notes'          => $notes,
                    'currency'       => $this->currency->code(),
                    'coupon_code'    => $coupon?->code,
                    'discount_total' => $discountAmount,
                    'subtotal'       => $totals['subtotal'],
                    'shipping_cost'  => $totals['shipping'],
                    'total'          => $totals['total'],
                    'payment_method' => 'stripe',
                    'payment_status' => 'pending',
                    'status'         => 'Pending',
                ]);

                foreach ($items as $it) {
                    // ── Bundle: expande em N OrderItems com preço rateado ─────
                    if ($it->bundle_id && $it->bundle) {
                        $bundle = $it->bundle;
                        $bundle->loadMissing('products');
                        $children = $bundle->products;
                        if ($children->isEmpty()) continue;

                        // Preço unitário do bundle (uma quantidade) é o $bundle->price.
                        // Distribuímos esse preço entre os children proporcionalmente
                        // ao preço de lista de cada um. Centralizamos arredondamento
                        // no último item para fechar a soma exata.
                        $bundleUnit = (float) $bundle->price;
                        $listSum = (float) $children->sum(fn ($p) => $p->price * $p->pivot->quantity);
                        $allocated = 0.0;
                        $childArr = $children->all();
                        foreach ($childArr as $idx => $p) {
                            $share = $listSum > 0
                                ? round(($p->price * $p->pivot->quantity / $listSum) * $bundleUnit, 2)
                                : round($bundleUnit / count($childArr), 2);
                            if ($idx === count($childArr) - 1) {
                                // último: ajusta diferença pra fechar exatamente
                                $share = round($bundleUnit - $allocated, 2);
                            } else {
                                $allocated += $share;
                            }

                            OrderItem::create([
                                'order_id'       => $order->id,
                                'product_id'     => $p->id,
                                'product_name'   => $p->name,
                                'product_type'   => $p->type,
                                'bundle_id'      => $bundle->id,
                                'bundle_name'    => $bundle->name,
                                'quantity'       => $it->quantity * (int) $p->pivot->quantity,
                                'price'          => $share,
                                'download_count' => 0,
                                'download_limit' => $p->isDigital()
                                    ? (int) ($p->digital?->download_limit ?? 5)
                                    : 0,
                                'license_key'    => ($p->isDigital() && $p->package_name && ! $p->isSubscription())
                                    ? OrderItem::generateLicenseKey()
                                    : null,
                            ]);
                            if ($p->isPhysical()) {
                                $p->decrement('stock', $it->quantity * $p->pivot->quantity);
                            }
                        }
                        continue;
                    }

                    if (! $it->product) continue;

                    // Produtos unique_per_buyer: a relação 1 asset ↔ 1 order_item é
                    // unívoca (UNIQUE INDEX no claimed_by_order_item_id). Se o
                    // cliente comprou quantity=N, criamos N OrderItems separados —
                    // cada um vai receber UM asset distinto do pool.
                    $isUnique = (bool) $it->product->isUniquePerBuyer();
                    $rows = $isUnique ? max(1, (int) $it->quantity) : 1;
                    $perRowQty = $isUnique ? 1 : (int) $it->quantity;

                    for ($i = 0; $i < $rows; $i++) {
                        OrderItem::create([
                            'order_id'       => $order->id,
                            'product_id'     => $it->product->id,
                            'product_name'   => $it->product->name,
                            'product_type'   => $it->product->type,
                            'quantity'       => $perRowQty,
                            'price'          => $it->product->priceFor($it->selected_cycle),
                            'selected_cycle' => $it->selected_cycle,
                            'download_count' => 0,
                            'download_limit' => $it->product->isDigital()
                                ? (int) ($it->product->digital?->download_limit ?? 5)
                                : 0,
                            // Todo item digital com package_name ganha license_key automática
                            // (one-time; assinaturas pegam key via Subscription na sync)
                            'license_key'    => ($it->product->isDigital() && $it->product->package_name && ! $it->product->isSubscription())
                                ? OrderItem::generateLicenseKey()
                                : null,
                        ]);
                    }

                    if ($it->product->isPhysical()) {
                        $it->product->decrement('stock', $it->quantity);
                    }
                }

                // ── Persiste activation values do checkout ───────────────────────
                // Cria uma OrderActivation pending e grava os valores que o cliente
                // preencheu no checkout (label denormalizado p/ histórico).
                if ($checkoutFields->isNotEmpty()) {
                    $activation = OrderActivation::create([
                        'order_id'    => $order->id,
                        'status'      => 'pending',
                        'admin_notes' => null,
                    ]);
                    foreach ($checkoutFields as $i => $f) {
                        ActivationValue::create([
                            'activation_id' => $activation->id,
                            'field_id'      => $f->id,
                            'label'         => $f->label,
                            'value'         => trim((string) ($activationValuesByField[$f->id] ?? '')),
                            'sort_order'    => $i,
                        ]);
                    }
                }

                return $order;
            });
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] checkout transaction failed: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return new JsonResponse(['error' => 'checkout_failed'], 500);
        }

        // Pedido grátis (open source / total 0) → pula Stripe e marca como pago.
        if ($isFreeOrder) {
            $order->payment_method = 'free';
            $order->payment_status = 'paid';
            $order->status = $hasPhysical ? 'Processing' : 'Delivered';
            $order->paid_at = Carbon::now();
            $order->save(); // observer: claim assets + provision user + welcome email
            // Registra redemption do cupom também em pedidos grátis (quando
            // foi o cupom que zerou o total).
            if ($coupon) $this->coupons->recordRedemption($coupon, $order);
            $this->cart->clear($request);
            return new JsonResponse([
                'data' => [
                    'order_id'  => $order->id,
                    'reference' => $order->reference,
                    'redirect'  => '/checkout/success/' . $order->id,
                ],
            ], 201);
        }

        // Stripe desabilitado → simula checkout offline (pending)
        if (! $this->stripe->isEnabled()) {
            $order->payment_method = 'offline';
            $order->save();
            $this->cart->clear($request);
            return new JsonResponse([
                'data' => [
                    'order_id'  => $order->id,
                    'reference' => $order->reference,
                    'redirect'  => '/checkout/success/' . $order->id,
                ],
            ], 201);
        }

        // Se houver cupom, garantimos o coupon id remoto no Stripe antes
        // de abrir a session (necessário para `discounts: [{coupon}]`).
        $stripeCouponId = null;
        if ($coupon) {
            try {
                $stripeCouponId = $this->coupons->ensureStripeCoupon($coupon);
            } catch (\Throwable $e) {
                // Não retornamos $e->getMessage() pro cliente — Stripe SDK
                // pode incluir partes da request (request_id, secret hint).
                // Logamos no servidor; cliente recebe só o erro genérico.
                $this->logger->warning('[marketplace] coupon stripe sync failed: ' . $e->getMessage());
                return new JsonResponse(['error' => 'coupon_stripe_sync'], 500);
            }
        }

        try {
            $session = $this->stripe->createSession($order, $stripeCouponId, (float) ($totals['stripe_fee'] ?? 0));
            $order->stripe_session_id = $session->id;
            $order->save();
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] stripe session create failed: ' . $e->getMessage());
            return new JsonResponse(['error' => 'stripe_failed'], 500);
        }

        $this->cart->clear($request);

        return new JsonResponse([
            'data' => [
                'order_id'   => $order->id,
                'reference'  => $order->reference,
                'session_id' => $session->id,
                'stripe_url' => $session->url,
            ],
        ], 201);
    }

    /**
     * Sanitiza inputs de billing — cap de comprimento por campo + strip
     * CR/LF (anti SMTP header injection se valor chegar em template de
     * email) + validação de email format. Mantém apenas chaves conhecidas
     * (descarta lixo do client). Não rejeita — só limpa/trunca; o
     * required-check downstream cuida da obrigatoriedade.
     */
    protected static function sanitizeBilling(array $raw): array
    {
        // Tamanhos pensados para uso real + margem; coluna no DB é VARCHAR
        // genérico mas limita-se aqui pra impedir 10MB no `notes`.
        $caps = [
            'full_name' => 200, 'phone'    => 50,
            'address1'  => 200, 'address2' => 200,
            'city'      => 100, 'postcode' => 30, 'country' => 80,
            'email'     => 200,
        ];
        $out = [];
        foreach ($caps as $field => $max) {
            $v = $raw[$field] ?? null;
            if (! is_string($v)) continue;
            $v = trim(mb_substr($v, 0, $max));
            // Strip CR/LF + null bytes pra todos os campos.
            $v = str_replace(["\r", "\n", "\0"], ['', ' ', ''], $v);
            $out[$field] = $v;
        }
        // Email com validate strict — se inválido, deixa como '' pra
        // disparar o required-check downstream.
        if (! empty($out['email']) && ! filter_var($out['email'], FILTER_VALIDATE_EMAIL)) {
            $out['email'] = '';
        }
        return $out;
    }
}
