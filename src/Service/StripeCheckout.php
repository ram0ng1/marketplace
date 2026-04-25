<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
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
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected Config $config,
        protected CurrencyFormatter $currency,
    ) {}

    public function isEnabled(): bool
    {
        return (bool) $this->settings->get('marketplace.stripe_enabled', false)
            && $this->settings->get('marketplace.stripe_secret_key');
    }

    protected function configure(): void
    {
        Stripe::setApiKey($this->settings->get('marketplace.stripe_secret_key'));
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
                    'product_data' => ['name' => 'Frete'],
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
                    'product_data' => ['name' => 'Taxa de processamento'],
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
        foreach ($order->items as $it) {
            $priceId = $it->product?->stripe_price_id;
            if (! $priceId) {
                throw new \RuntimeException("Produto '{$it->product_name}' sem stripe_price_id configurado");
            }
            $lineItems[] = ['price' => $priceId, 'quantity' => $it->quantity];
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
     */
    public function cancelSubscription(string $stripeSubId): StripeSubscription
    {
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        $client = new \Stripe\StripeClient($secret);
        return $client->subscriptions->cancel($stripeSubId);
    }

    /**
     * Programa cancelamento ao fim do período atual.
     */
    public function cancelSubscriptionAtPeriodEnd(string $stripeSubId): StripeSubscription
    {
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        $client = new \Stripe\StripeClient($secret);
        return $client->subscriptions->update($stripeSubId, ['cancel_at_period_end' => true]);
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

        $changed = false;
        $currency = strtolower($this->currency->code());
        $amount   = $this->currency->toStripeAmount((float) $product->price);
        $interval = $product->billing_cycle === 'yearly' ? 'year' : 'month';

        // 1) Stripe Product — upsert
        if (! $product->stripe_product_id) {
            $stripeProduct = StripeProduct::create([
                'name'        => $product->name,
                'description' => $product->description ?: null,
                'metadata'    => ['marketplace_product_id' => (string) $product->id],
            ]);
            $product->stripe_product_id = $stripeProduct->id;
            $changed = true;
        } else {
            try {
                StripeProduct::update($product->stripe_product_id, [
                    'name'        => $product->name,
                    'description' => $product->description ?: null,
                ]);
            } catch (\Throwable) {
                // Produto do Stripe foi apagado manualmente — recria
                $stripeProduct = StripeProduct::create([
                    'name'     => $product->name,
                    'metadata' => ['marketplace_product_id' => (string) $product->id],
                ]);
                $product->stripe_product_id = $stripeProduct->id;
                $changed = true;
            }
        }

        // 2) Stripe Price — checa se o atual ainda casa; se não, cria novo
        $needsNewPrice = empty($product->stripe_price_id);
        if (! $needsNewPrice) {
            try {
                $existing = StripePrice::retrieve($product->stripe_price_id);
                $sameAmount   = (int) $existing->unit_amount === (int) $amount;
                $sameCurrency = strtolower((string) $existing->currency) === $currency;
                $sameInterval = ($existing->recurring->interval ?? null) === $interval;
                if (! ($sameAmount && $sameCurrency && $sameInterval)) {
                    $needsNewPrice = true;
                }
            } catch (\Throwable) {
                $needsNewPrice = true;
            }
        }

        if ($needsNewPrice) {
            // Desativa o Price antigo (não apaga — Stripe não deixa)
            if ($product->stripe_price_id) {
                try { StripePrice::update($product->stripe_price_id, ['active' => false]); }
                catch (\Throwable) { /* ignora */ }
            }
            $newPrice = StripePrice::create([
                'product'     => $product->stripe_product_id,
                'unit_amount' => $amount,
                'currency'    => $currency,
                'recurring'   => ['interval' => $interval],
            ]);
            $product->stripe_price_id = $newPrice->id;
            $changed = true;
        }

        return $changed;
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
