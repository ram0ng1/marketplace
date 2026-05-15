<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Locale\TranslatorInterface;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Product;
use Stripe\Checkout\Session as StripeSession;
use Stripe\Customer as StripeCustomer;
use Stripe\Price as StripePrice;
use Stripe\Product as StripeProduct;
use Stripe\Stripe;
use Stripe\Subscription as StripeSubscription;
use Stripe\Webhook;

class StripeCheckout
{
    /**
     * Versão da API do Stripe fixada explicitamente.
     *
     * O SDK stripe/stripe-php ^20 fixa por padrão a API `2026-04-22.dahlia`,
     * que já carrega as breaking changes da era "basil" (`2025-03-31.basil`,
     * introduzida no SDK 17): `subscription.current_period_start/end` saíram
     * do objeto Subscription e foram para os `items`, e `invoice.subscription`
     * foi removido. Este código lê esses campos no formato pré-basil
     * (ver StripeWebhookController e createMigrationSubscription()).
     *
     * Fixar a versão aqui mantém o bump do SDK (correções de segurança,
     * dependência atual) SEM mudança de comportamento: as chamadas continuam
     * recebendo objetos no mesmo shape de `2025-02-24.acacia` — exatamente a
     * versão que o stripe-php 16.x (range anterior, `^13|14|15|16`) já fixava
     * em `\Stripe\Util\ApiVersion::CURRENT`.
     *
     * Migrar para a API basil/dahlia (ler `current_period_*` dos items, tratar
     * a remoção de `invoice.subscription`) é uma tarefa deliberada à parte que
     * exige validação no modo de teste do Stripe — NÃO foi feita aqui.
     */
    public const STRIPE_API_VERSION = '2025-02-24.acacia';

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected Config $config,
        protected CurrencyFormatter $currency,
        protected TranslatorInterface $translator,
        protected LoggerInterface $logger,
    ) {}

    /**
     * Tradução com fallback. Como esse serviço roda em request handlers,
     * o Translator do Flarum já vem com o locale do ator atual aplicado.
     * Se a chave não estiver no YAML, devolve o $fallback (em PT-BR pra
     * não vazar a key bruta no checkout do Stripe).
     */
    protected function t(string $key, string $fallback): string
    {
        $val = (string) $this->translator->trans('ramon-marketplace.' . $key);
        return ($val === '' || $val === 'ramon-marketplace.' . $key) ? $fallback : $val;
    }

    public function isEnabled(): bool
    {
        return (bool) $this->settings->get('marketplace.stripe_enabled', false)
            && $this->settings->get('marketplace.stripe_secret_key');
    }

    protected function configure(): void
    {
        Stripe::setApiKey($this->settings->get('marketplace.stripe_secret_key'));
        Stripe::setApiVersion(self::STRIPE_API_VERSION);
    }

    public function createSession(Order $order, ?string $stripeCouponId = null, float $stripeFee = 0.0): StripeSession
    {
        $this->configure();

        $order->loadMissing('items.product');

        // Se algum item tem billing_cycle=subscription, criamos uma sessão de assinatura.
        // Nesse caso TODOS os itens precisam ter stripe_price_id (Price recorrente do Stripe).
        $hasSubscription = $order->items->contains(fn ($i) => $i->product?->isSubscription());
        if ($hasSubscription) {
            return $this->createSubscriptionSession($order, $stripeCouponId, $stripeFee);
        }

        $lineItems = [];
        foreach ($order->items as $it) {
            $name = $it->bundle_name
                ? $it->bundle_name . ' · ' . $it->product_name
                : $it->product_name;
            $lineItems[] = [
                'quantity'   => $it->quantity,
                'price_data' => [
                    'currency'     => strtolower($this->currency->code()),
                    'unit_amount'  => $this->currency->toStripeAmount($it->price),
                    'product_data' => [
                        'name' => $name,
                    ],
                ],
            ];
        }

        if ((float) $order->shipping_cost > 0) {
            $lineItems[] = [
                'quantity'   => 1,
                'price_data' => [
                    'currency'     => strtolower($this->currency->code()),
                    'unit_amount'  => $this->currency->toStripeAmount($order->shipping_cost),
                    'product_data' => ['name' => $this->t('forum.checkout.stripe_label_shipping', 'Frete')],
                ],
            ];
        }

        // Taxa de processamento (gross-up Stripe) repassada ao cliente,
        // se a setting estiver ligada e fee > 0.
        if ($stripeFee > 0) {
            $lineItems[] = [
                'quantity'   => 1,
                'price_data' => [
                    'currency'     => strtolower($this->currency->code()),
                    'unit_amount'  => $this->currency->toStripeAmount($stripeFee),
                    'product_data' => ['name' => $this->t('forum.checkout.stripe_label_processing_fee', 'Taxa de processamento')],
                ],
            ];
        }

        $base = rtrim($this->config->url(), '/');

        $payload = [
            'mode'                 => 'payment',
            'payment_method_types' => ['card'],
            'line_items'           => $lineItems,
            'customer_email'       => $order->email,
            'client_reference_id'  => $order->reference,
            'metadata'             => [
                'order_id'        => (string) $order->id,
                'order_reference' => $order->reference,
            ],
            'success_url' => $base . '/checkout/success/' . $order->id . '?session_id={CHECKOUT_SESSION_ID}',
            'cancel_url'  => $base . '/cart',
        ];
        if ($stripeCouponId) {
            $payload['discounts'] = [['coupon' => $stripeCouponId]];
        }
        return StripeSession::create($payload);
    }

    /**
     * Sessão do Stripe no modo "subscription" — todos os itens devem ter
     * stripe_price_id (Price recorrente criado no dashboard do Stripe).
     */
    public function createSubscriptionSession(Order $order, ?string $stripeCouponId = null, float $stripeFee = 0.0): StripeSession
    {
        $this->configure();
        $order->loadMissing('items.product');

        $lineItems = [];
        $primaryInterval = 'month';
        foreach ($order->items as $it) {
            // Usa o stripe_price_id do CICLO escolhido pelo cliente. Quando
            // o produto não tem ciclo dual, stripePriceIdFor() devolve o
            // price_id padrão (mensal/anual conforme billing_cycle do produto).
            $priceId = $it->product?->stripePriceIdFor($it->selected_cycle);
            if (! $priceId) {
                throw new \RuntimeException("Produto '{$it->product_name}' sem stripe_price_id configurado");
            }
            $lineItems[] = ['price' => $priceId, 'quantity' => $it->quantity];

            // Captura o intervalo dominante pra alinhar a taxa recorrente
            // ao mesmo ciclo do produto (mensal × anual).
            $cycle = $it->selected_cycle ?? $it->product?->billing_cycle;
            if ($cycle === 'yearly') $primaryInterval = 'year';
        }

        // ── Taxa de processamento recorrente ─────────────────────────────
        // Sem isso, a taxa aparece no resumo do checkout local mas o Stripe
        // cobra apenas os Prices dos produtos — cliente paga MENOS do que
        // o Order.total, e a taxa some. Adicionamos como line item inline
        // (price_data com recurring), que o Stripe aceita em subscription.
        // O interval casa com o ciclo dominante do produto pra cobrar todo
        // ciclo junto da fatura principal.
        if ($stripeFee > 0) {
            $lineItems[] = [
                'quantity'   => 1,
                'price_data' => [
                    'currency'     => strtolower($this->currency->code()),
                    'unit_amount'  => $this->currency->toStripeAmount($stripeFee),
                    'recurring'    => ['interval' => $primaryInterval],
                    'product_data' => ['name' => $this->t('forum.checkout.stripe_label_processing_fee', 'Taxa de processamento')],
                ],
            ];
        }

        $base = rtrim($this->config->url(), '/');

        $payload = [
            'mode'                 => 'subscription',
            'payment_method_types' => ['card'],
            'line_items'           => $lineItems,
            'customer_email'       => $order->email,
            'client_reference_id'  => $order->reference,
            'metadata'             => [
                'order_id'        => (string) $order->id,
                'order_reference' => $order->reference,
                'user_id'         => (string) ($order->user_id ?? ''),
            ],
            'subscription_data'    => [
                'metadata' => [
                    'order_id'        => (string) $order->id,
                    'order_reference' => $order->reference,
                    'user_id'         => (string) ($order->user_id ?? ''),
                    'product_ids'     => $order->items->pluck('product_id')->implode(','),
                ],
            ],
            'success_url' => $base . '/checkout/success/' . $order->id . '?session_id={CHECKOUT_SESSION_ID}',
            'cancel_url'  => $base . '/cart',
        ];
        if ($stripeCouponId) {
            $payload['discounts'] = [['coupon' => $stripeCouponId]];
        }
        return StripeSession::create($payload);
    }

    /**
     * Cancela uma assinatura imediatamente no Stripe (não espera fim do período).
     * Usa o StripeClient porque cancel() não é estático em versões recentes do SDK.
     *
     * Aceita uma `$overrideSecretKey` opcional pra usar a key alternativa
     * (modo anterior) quando o resource não existe no modo atual.
     */
    public function cancelSubscription(string $stripeSubId, ?string $overrideSecretKey = null): StripeSubscription
    {
        $secret = $overrideSecretKey ?: (string) $this->settings->get('marketplace.stripe_secret_key');
        $client = new \Stripe\StripeClient(['api_key' => $secret, 'stripe_version' => self::STRIPE_API_VERSION]);
        return $client->subscriptions->cancel($stripeSubId);
    }

    /**
     * Programa cancelamento ao fim do período atual.
     */
    public function cancelSubscriptionAtPeriodEnd(string $stripeSubId, ?string $overrideSecretKey = null): StripeSubscription
    {
        $secret = $overrideSecretKey ?: (string) $this->settings->get('marketplace.stripe_secret_key');
        $client = new \Stripe\StripeClient(['api_key' => $secret, 'stripe_version' => self::STRIPE_API_VERSION]);
        return $client->subscriptions->update($stripeSubId, ['cancel_at_period_end' => true]);
    }

    /**
     * Retorna a key Stripe alternativa (do modo anterior) configurada pelo
     * admin, ou string vazia se não tiver. Útil pra retentativas em
     * cenário test↔live migration.
     */
    public function alternateSecretKey(): string
    {
        return (string) $this->settings->get('marketplace.stripe_secret_key_alt', '');
    }

    /**
     * Refund parcial ou total via PaymentIntent. Usado quando o pool
     * unique_per_buyer zera entre o pagamento e a entrega — não temos
     * arquivo pra entregar, então devolvemos o dinheiro automaticamente.
     *
     * $amount: em unidade monetária (ex: 9.90). Convertido pro cent na hora.
     * $idempotencyKey: passado ao Stripe via Request Options para dedupe
     *   no lado deles. Crítico para refunds parciais — Stripe permite
     *   stacking de refunds parciais sucessivos, então retry de rede com a
     *   mesma intent + amount duplicaria o refund sem essa chave. Use algo
     *   estável e único por solicitação (ex.: "refund-request-{$id}",
     *   "pool-refund-order-item-{$id}"); reutilizar a chave faz Stripe
     *   retornar o refund original em vez de criar outro (CLAUDE.md §38.7).
     * Retorna o ID do refund no Stripe, ou null em caso de erro.
     */
    public function refundPaymentIntent(
        string $paymentIntentId,
        ?float $amount = null,
        string $reason = 'requested_by_customer',
        ?string $idempotencyKey = null,
    ): ?string {
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        if ($secret === '') return null;
        $client = new \Stripe\StripeClient(['api_key' => $secret, 'stripe_version' => self::STRIPE_API_VERSION]);

        $params = [
            'payment_intent' => $paymentIntentId,
            'reason'         => $reason,
        ];
        if ($amount !== null) {
            $params['amount'] = $this->currency->toStripeAmount($amount);
        }
        $opts = $idempotencyKey !== null && $idempotencyKey !== ''
            ? ['idempotency_key' => $idempotencyKey]
            : [];

        try {
            $refund = $client->refunds->create($params, $opts);
            return $refund->id ?? null;
        } catch (\Throwable $e) {
            // Tenta com a alt key (caso intent seja do modo anterior).
            // Atenção: a alt-key roda em UMA CONTA Stripe diferente, então
            // o namespace de idempotency_key é independente — reutilizar a
            // chave aqui é seguro e DESEJÁVEL (mesma semântica do retry).
            $alt = $this->alternateSecretKey();
            if ($alt !== '' && $alt !== $secret) {
                try {
                    $altClient = new \Stripe\StripeClient(['api_key' => $alt, 'stripe_version' => self::STRIPE_API_VERSION]);
                    $refund = $altClient->refunds->create($params, $opts);
                    return $refund->id ?? null;
                } catch (\Throwable $altE) {
                    // Log explícito da segunda tentativa pra não perder contexto
                    // do que falhou (key errada, conta suspensa, intent inexistente).
                    $this->logger->warning('[marketplace] refund alt-key fallback failed: ' . $altE->getMessage(), [
                        'payment_intent' => $paymentIntentId,
                        'primary_error'  => $e->getMessage(),
                    ]);
                }
            }
            throw $e;
        }
    }

    /**
     * Reverte um cancelamento agendado — só funciona enquanto a sub
     * ainda está vigente (status active/trialing/past_due e dentro do
     * current_period_end). Stripe troca cancel_at_period_end pra false
     * e a sub continua renovando normalmente.
     */
    public function reactivateSubscription(string $stripeSubId): StripeSubscription
    {
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        $client = new \Stripe\StripeClient(['api_key' => $secret, 'stripe_version' => self::STRIPE_API_VERSION]);
        return $client->subscriptions->update($stripeSubId, ['cancel_at_period_end' => false]);
    }

    public function retrieveSubscription(string $stripeSubId): StripeSubscription
    {
        $this->configure();
        return StripeSubscription::retrieve($stripeSubId);
    }

    /**
     * Garante que o produto tem um Stripe Product + Price recorrente que
     * casa com o billing_cycle e o preço configurados localmente. Cria ou
     * reaproveita conforme necessário e persiste os IDs no modelo local.
     *
     * - Stripe Product: criado/atualizado (upsert via stripe_product_id)
     * - Stripe Price: Prices são imutáveis. Se preço/ciclo/moeda divergirem
     *   do Price atual, criamos um NOVO Price (o antigo fica inativo mas
     *   assinantes já ligados a ele mantêm a tarifa — Stripe mantém-os no
     *   Price original até upgrade/downgrade explícito).
     *
     * Só opera em produtos de assinatura (monthly/yearly). Retorna true se
     * alterou algo no modelo local (caller deve salvar).
     */
    public function syncStripePrice(Product $product): bool
    {
        if (! $product->isSubscription()) return false;
        if ((float) $product->price <= 0)  return false;
        if (! $this->isEnabled()) return false;

        $this->configure();

        $changed = $this->ensureStripeProduct($product);

        // ── Price principal ────────────────────────────────────────────
        // Quando dual: `price` é SEMPRE o mensal (price_yearly cobre o anual).
        // Quando não-dual: `price` casa com o `billing_cycle` do produto.
        $primaryInterval = $product->hasDualBilling()
            ? 'month'
            : ($product->billing_cycle === 'yearly' ? 'year' : 'month');
        if ($this->ensurePriceFor(
            $product,
            $product->stripe_price_id,
            (float) $product->price,
            $primaryInterval,
            function (?string $newId) use ($product) { $product->stripe_price_id = $newId; }
        )) {
            $changed = true;
        }

        // ── Price secundário (anual, dual-billing apenas) ──────────────
        // Auto-criação do "Stripe Price ID — anual" pedido pelo admin —
        // sem precisar mais colar Price ID manualmente: marca o checkbox
        // "Permitir cliente escolher mensal × anual" + define price_yearly,
        // o Stripe Price recorrente anual é criado aqui.
        if ($product->hasDualBilling()) {
            if ($this->ensurePriceFor(
                $product,
                $product->stripe_price_id_yearly,
                (float) $product->price_yearly,
                'year',
                function (?string $newId) use ($product) { $product->stripe_price_id_yearly = $newId; }
            )) {
                $changed = true;
            }
        } elseif ($product->stripe_price_id_yearly) {
            // Admin desligou dual-billing — desativa o Price anual antigo
            // pra ele não aparecer no Stripe Dashboard como ativo solto.
            try { StripePrice::update($product->stripe_price_id_yearly, ['active' => false]); }
            catch (\Throwable) { /* ignora */ }
            $product->stripe_price_id_yearly = null;
            $changed = true;
        }

        return $changed;
    }

    /**
     * Garante que o Stripe Product associado existe. Cria se não tem,
     * atualiza name/description se já tem; recria se foi apagado lá.
     * Retorna true se alterou algo no modelo local.
     */
    protected function ensureStripeProduct(Product $product): bool
    {
        if (! $product->stripe_product_id) {
            $stripeProduct = StripeProduct::create([
                'name'        => $product->name,
                'description' => $product->description ?: null,
                'metadata'    => ['marketplace_product_id' => (string) $product->id],
            ]);
            $product->stripe_product_id = $stripeProduct->id;
            return true;
        }
        try {
            StripeProduct::update($product->stripe_product_id, [
                'name'        => $product->name,
                'description' => $product->description ?: null,
            ]);
            return false;
        } catch (\Throwable) {
            $stripeProduct = StripeProduct::create([
                'name'     => $product->name,
                'metadata' => ['marketplace_product_id' => (string) $product->id],
            ]);
            $product->stripe_product_id = $stripeProduct->id;
            return true;
        }
    }

    /**
     * Garante que existe um Stripe Price com (amount, currency, interval) pro
     * produto. Se o $currentPriceId já casa, não faz nada. Se não casa ou
     * está vazio, desativa o antigo e cria um novo, chamando $assign com o
     * novo ID. Retorna true se mudou algo.
     */
    protected function ensurePriceFor(
        Product $product,
        ?string $currentPriceId,
        float $amountFloat,
        string $interval,
        callable $assign,
    ): bool {
        if ($amountFloat <= 0) return false;
        $currency = strtolower($this->currency->code());
        $amount   = $this->currency->toStripeAmount($amountFloat);

        $needsNew = empty($currentPriceId);
        if (! $needsNew) {
            try {
                $existing = StripePrice::retrieve($currentPriceId);
                $sameAmount   = (int) $existing->unit_amount === (int) $amount;
                $sameCurrency = strtolower((string) $existing->currency) === $currency;
                $sameInterval = ($existing->recurring->interval ?? null) === $interval;
                $isActive     = ! empty($existing->active);
                if (! ($sameAmount && $sameCurrency && $sameInterval && $isActive)) {
                    $needsNew = true;
                }
            } catch (\Throwable) {
                $needsNew = true;
            }
        }

        if (! $needsNew) return false;

        // Desativa o Price antigo (Stripe não permite delete; assinantes
        // existentes continuam ligados ao price_id antigo até upgrade).
        if ($currentPriceId) {
            try { StripePrice::update($currentPriceId, ['active' => false]); }
            catch (\Throwable) { /* ignora */ }
        }
        $newPrice = StripePrice::create([
            'product'     => $product->stripe_product_id,
            'unit_amount' => $amount,
            'currency'    => $currency,
            'recurring'   => ['interval' => $interval],
        ]);
        $assign($newPrice->id);
        return true;
    }

    public function constructEvent(string $payload, string $signatureHeader): \Stripe\Event
    {
        $secret = $this->settings->get('marketplace.stripe_webhook_secret');
        if (! $secret) {
            throw new \RuntimeException('Stripe webhook secret not configured');
        }
        return Webhook::constructEvent($payload, $signatureHeader, $secret);
    }

    public function publishableKey(): string
    {
        return (string) $this->settings->get('marketplace.stripe_publishable_key', '');
    }

    /**
     * Busca ou cria um Customer no Stripe pra um usuário do fórum
     * (idempotente — usa o e-mail como chave). Retorna o customer ID.
     */
    public function ensureCustomer(User $user): ?string
    {
        if (! $this->isEnabled()) return null;
        $this->configure();

        // Tenta achar por e-mail (paginação simples; se houver mais de
        // 1 customer com o mesmo e-mail no Stripe, pega o primeiro —
        // raro em prática).
        $email = $user->email;
        if (! $email) return null;

        $existing = StripeCustomer::all(['email' => $email, 'limit' => 1]);
        if (! empty($existing->data)) {
            return $existing->data[0]->id;
        }

        $customer = StripeCustomer::create([
            'email' => $email,
            'name'  => $user->display_name,
            'metadata' => [
                'flarum_user_id' => (string) $user->id,
            ],
        ]);
        return $customer->id;
    }

    /**
     * Cria uma Subscription no Stripe pra cliente legado (cadastro
     * manual). O parâmetro `$trialEnd` (timestamp UNIX) faz Stripe
     * NÃO cobrar imediatamente — a primeira fatura é gerada na data
     * informada. Útil pra migrar clientes com ciclo já em andamento.
     *
     * Retorna [stripe_subscription_id, stripe_customer_id, current_period_end]
     * ou null em caso de falha.
     */
    public function createMigrationSubscription(
        User $user,
        Product $product,
        ?int $trialEnd = null
    ): ?array {
        if (! $this->isEnabled()) return null;
        if (! $product->stripe_price_id) {
            throw new \RuntimeException("Produto '{$product->name}' não tem stripe_price_id configurado");
        }

        $this->configure();

        $customerId = $this->ensureCustomer($user);
        if (! $customerId) return null;

        $payload = [
            'customer' => $customerId,
            'items'    => [['price' => $product->stripe_price_id]],
            'metadata' => [
                'flarum_user_id'  => (string) $user->id,
                'product_id'      => (string) $product->id,
                'created_via'     => 'admin_manual',
            ],
            // Sem cartão na hora — quando trial_end chegar, Stripe vai
            // tentar cobrar. Se ainda não houver método de pagamento,
            // a sub vira `incomplete` e o webhook avisa o admin.
            'payment_behavior' => 'default_incomplete',
            // Permite criar sem `default_payment_method` setado.
            'payment_settings' => [
                'save_default_payment_method' => 'on_subscription',
            ],
        ];

        if ($trialEnd && $trialEnd > time()) {
            $payload['trial_end'] = $trialEnd;
        }

        $sub = StripeSubscription::create($payload);

        return [
            'stripe_subscription_id' => $sub->id,
            'stripe_customer_id'     => $customerId,
            'current_period_end'     => $sub->current_period_end ?? $trialEnd,
            'status'                 => $sub->status, // tipicamente 'trialing'
        ];
    }
}
