<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Locale\TranslatorInterface;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\GiftCard;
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
     * Versão da API do Stripe. Vazio usa o default do SDK; diferenças de
     * formato (basil/dahlia vs acacia) são absorvidas por {@see StripeCompat}.
     */
    public const STRIPE_API_VERSION = '';

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected Config $config,
        protected CurrencyFormatter $currency,
        protected TranslatorInterface $translator,
        protected LoggerInterface $logger,
    ) {
    }

    /**
     * Traduz uma chave de locale com fallback. O Translator já vem com o
     * locale do ator aplicado quando chega aqui.
     */
    protected function t(string $key, string $fallback): string
    {
        $val = (string) $this->translator->trans('ramon-marketplace.'.$key);
        return ($val === '' || $val === 'ramon-marketplace.'.$key) ? $fallback : $val;
    }

    public function isEnabled(): bool
    {
        return (bool) $this->settings->get('marketplace.stripe_enabled', false)
            && $this->settings->get('marketplace.stripe_secret_key');
    }

    /**
     * Arquiva no Stripe o Product espelhado e desativa os Prices (mensal/anual).
     * O Stripe não DELETA Product com Price/assinatura — arquivar (`active=false`)
     * é o equivalente. Chamado só no hard-delete do produto, que já é bloqueado
     * quando há compra/assinatura, então não há assinatura ativa pra cancelar.
     * Best-effort: falha de rede é logada, não impede a remoção local.
     */
    public function archiveProduct(Product $product): void
    {
        if (! $this->isEnabled() || ! $product->stripe_product_id) {
            return;
        }
        $this->configure();

        foreach ([$product->stripe_price_id, $product->stripe_price_id_yearly] as $priceId) {
            if (! $priceId) {
                continue;
            }
            try {
                StripePrice::update($priceId, ['active' => false]);
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] falha ao desativar Stripe Price no delete: '.$e->getMessage(), [
                    'product_id' => $product->id,
                    'price_id'   => $priceId,
                ]);
            }
        }

        try {
            StripeProduct::update($product->stripe_product_id, ['active' => false]);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] falha ao arquivar Stripe Product no delete: '.$e->getMessage(), [
                'product_id'        => $product->id,
                'stripe_product_id' => $product->stripe_product_id,
            ]);
        }
    }

    protected function configure(): void
    {
        Stripe::setApiKey($this->settings->get('marketplace.stripe_secret_key'));
        if (self::STRIPE_API_VERSION !== '') {
            Stripe::setApiVersion(self::STRIPE_API_VERSION);
        }
    }

    protected function clientArgs(string $secret): array
    {
        $args = ['api_key' => $secret];
        if (self::STRIPE_API_VERSION !== '') {
            $args['stripe_version'] = self::STRIPE_API_VERSION;
        }
        return $args;
    }

    public function createSession(Order $order, ?string $stripeCouponId = null, float $stripeFee = 0.0): StripeSession
    {
        $this->configure();

        $order->loadMissing('items.product');

        $hasSubscription = $order->items->contains(fn ($i) => $i->product?->isSubscription());
        if ($hasSubscription) {
            return $this->createSubscriptionSession($order, $stripeCouponId, $stripeFee);
        }

        $lineItems = [];
        foreach ($order->items as $it) {
            $name = $it->bundle_name
                ? $it->bundle_name.' · '.$it->product_name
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
            // Liga a charge ao transfer_group do pedido para que os Transfers
            // por vendedor (separate charges & transfers, F1) o referenciem.
            'payment_intent_data'  => ['transfer_group' => $order->reference],
            'success_url' => $base.'/checkout/success/'.$order->id.'?session_id={CHECKOUT_SESSION_ID}',
            'cancel_url'  => $base.'/cart',
        ];
        if ($stripeCouponId) {
            $payload['discounts'] = [['coupon' => $stripeCouponId]];
        }
        return StripeSession::create($payload);
    }

    /**
     * Sessão dedicada de COMPRA de gift card, fora da máquina de Order. O
     * metadata gift_card_id roteia a ativação no webhook (EventProcessor). O
     * cartão sai `pending` e vira `active` (com saldo) quando o pagamento
     * liquida.
     */
    public function createGiftCardSession(GiftCard $card, ?string $buyerEmail): StripeSession
    {
        $this->configure();

        $base = rtrim($this->config->url(), '/');

        $payload = [
            'mode'                 => 'payment',
            'payment_method_types' => ['card'],
            'line_items'           => [[
                'quantity'   => 1,
                'price_data' => [
                    'currency'     => strtolower($this->currency->code()),
                    'unit_amount'  => $this->currency->toStripeAmount((float) $card->initial_amount),
                    'product_data' => ['name' => $this->t('forum.gift_cards.stripe_label', 'Gift card')],
                ],
            ]],
            'metadata'    => ['gift_card_id' => (string) $card->id, 'purpose' => 'gift_card'],
            'success_url' => $base.'/gift-cards?purchased='.$card->id,
            'cancel_url'  => $base.'/gift-cards',
        ];
        if ($buyerEmail) {
            $payload['customer_email'] = $buyerEmail;
        }

        return StripeSession::create($payload);
    }

    /**
     * Status de onboarding de uma conta Connect. Usado ao conectar (callback)
     * e ao reprocessar repasses no webhook account.updated. Falha → ambos false
     * (mantém o repasse `held` até a conta liberar).
     *
     * @return array{charges_enabled: bool, payouts_enabled: bool}
     */
    public function retrieveAccountStatus(string $accountId): array
    {
        $this->configure();
        try {
            $acct = \Stripe\Account::retrieve($accountId);
            return [
                'charges_enabled' => (bool) ($acct->charges_enabled ?? false),
                'payouts_enabled' => (bool) ($acct->payouts_enabled ?? false),
            ];
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] stripe account retrieve failed: '.$e->getMessage(), [
                'account_id' => $accountId,
            ]);
            return ['charges_enabled' => false, 'payouts_enabled' => false];
        }
    }

    /**
     * Cria um Transfer da conta plataforma para a conta do vendedor. A
     * `idempotency_key` (derivada de pedido+vendedor) torna retentativas
     * seguras — o Stripe devolve o mesmo Transfer em vez de criar outro.
     *
     * @param array<string, string> $metadata
     */
    public function createTransfer(
        float $amount,
        string $destinationAccountId,
        string $transferGroup,
        string $idempotencyKey,
        array $metadata = [],
        ?string $sourceTransaction = null,
    ): ?string {
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        if ($secret === '') {
            return null;
        }
        $client = new \Stripe\StripeClient($this->clientArgs($secret));
        $params = [
            'amount'         => $this->currency->toStripeAmount($amount),
            'currency'       => strtolower($this->currency->code()),
            'destination'    => $destinationAccountId,
            'transfer_group' => $transferGroup,
            'metadata'       => $metadata,
        ];
        // O Stripe EXIGE `source_transaction` (a charge de origem) em Transfers
        // cujo destino é uma conta no Brasil; amarrar à charge tambem garante
        // disponibilidade dos fundos. Inócuo nas demais regiões.
        if ($sourceTransaction !== null && $sourceTransaction !== '') {
            $params['source_transaction'] = $sourceTransaction;
        }
        $transfer = $client->transfers->create($params, ['idempotency_key' => $idempotencyKey]);

        return $transfer->id ?? null;
    }

    /**
     * Resolve a charge (`ch_...`) de um PaymentIntent — usada como
     * `source_transaction` no Transfer ao vendedor (obrigatória p/ destinos no
     * Brasil). Devolve null quando não há PI ou charge associada.
     */
    public function chargeIdForPaymentIntent(?string $paymentIntentId): ?string
    {
        $paymentIntentId = trim((string) $paymentIntentId);
        if ($paymentIntentId === '') {
            return null;
        }
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        if ($secret === '') {
            return null;
        }
        $client = new \Stripe\StripeClient($this->clientArgs($secret));
        $pi = $client->paymentIntents->retrieve($paymentIntentId, []);
        $charge = $pi->latest_charge ?? null;

        return is_string($charge) && $charge !== '' ? $charge : null;
    }

    /**
     * Reverte (total ou parcial) um Transfer feito a um vendedor — usado no
     * refund seller-aware para clawback do repasse. Idempotente pela key.
     */
    public function reverseTransfer(string $transferId, ?float $amount, string $idempotencyKey): ?string
    {
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        if ($secret === '') {
            return null;
        }
        $client = new \Stripe\StripeClient($this->clientArgs($secret));

        $params = [];
        if ($amount !== null) {
            $params['amount'] = $this->currency->toStripeAmount($amount);
        }
        $reversal = $client->transfers->createReversal($transferId, $params, ['idempotency_key' => $idempotencyKey]);

        return $reversal->id ?? null;
    }

    /**
     * Cria uma Checkout Session em modo subscription. Todos os itens precisam
     * de um Stripe Price recorrente configurado.
     */
    public function createSubscriptionSession(Order $order, ?string $stripeCouponId = null, float $stripeFee = 0.0): StripeSession
    {
        $this->configure();
        $order->loadMissing('items.product');

        $lineItems = [];
        $primaryInterval = 'month';
        foreach ($order->items as $it) {
            $priceId = $it->product?->stripePriceIdFor($it->selected_cycle);
            if (!$priceId) {
                throw new \RuntimeException("Produto '{$it->product_name}' sem stripe_price_id configurado");
            }
            $lineItems[] = ['price' => $priceId, 'quantity' => $it->quantity];

            $cycle = $it->product ? $it->product->resolveCycle($it->selected_cycle) : null;
            if ($cycle === 'yearly') {
                $primaryInterval = 'year';
            }
        }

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
            'success_url' => $base.'/checkout/success/'.$order->id.'?session_id={CHECKOUT_SESSION_ID}',
            'cancel_url'  => $base.'/cart',
        ];
        if ($stripeCouponId) {
            $payload['discounts'] = [['coupon' => $stripeCouponId]];
        }
        return StripeSession::create($payload);
    }

    /**
     * Cancela uma assinatura imediatamente. Aceita uma key alternativa para o
     * caso de o recurso viver no modo oposto (test ↔ live).
     */
    public function cancelSubscription(string $stripeSubId, ?string $overrideSecretKey = null): StripeSubscription
    {
        $secret = $overrideSecretKey ?: (string) $this->settings->get('marketplace.stripe_secret_key');
        $client = new \Stripe\StripeClient($this->clientArgs($secret));
        return $client->subscriptions->cancel($stripeSubId);
    }

    /**
     * Agenda o cancelamento para o fim do período atual.
     */
    public function cancelSubscriptionAtPeriodEnd(string $stripeSubId, ?string $overrideSecretKey = null): StripeSubscription
    {
        $secret = $overrideSecretKey ?: (string) $this->settings->get('marketplace.stripe_secret_key');
        $client = new \Stripe\StripeClient($this->clientArgs($secret));
        return $client->subscriptions->update($stripeSubId, ['cancel_at_period_end' => true]);
    }

    /**
     * Secret do modo alternativo, usada como fallback em migrações test ↔ live.
     */
    public function alternateSecretKey(): string
    {
        return (string) $this->settings->get('marketplace.stripe_secret_key_alt', '');
    }

    /**
     * Emite refund parcial ou total contra um PaymentIntent. Passe uma
     * `idempotency_key` estável para que retentativas de rede não acumulem.
     */
    public function refundPaymentIntent(
        string $paymentIntentId,
        ?float $amount = null,
        string $reason = 'requested_by_customer',
        ?string $idempotencyKey = null,
    ): ?string {
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        if ($secret === '') {
            return null;
        }
        $client = new \Stripe\StripeClient($this->clientArgs($secret));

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
            $alt = $this->alternateSecretKey();
            if ($alt !== '' && $alt !== $secret) {
                try {
                    $altClient = new \Stripe\StripeClient($this->clientArgs($alt));
                    $refund = $altClient->refunds->create($params, $opts);
                    return $refund->id ?? null;
                } catch (\Throwable $altE) {
                    $this->logger->warning('[marketplace] refund alt-key fallback failed: '.$altE->getMessage(), [
                        'payment_intent' => $paymentIntentId,
                        'primary_error'  => $e->getMessage(),
                    ]);
                }
            }
            throw $e;
        }
    }

    /**
     * Desfaz um cancelamento agendado enquanto a assinatura ainda está cobrável.
     */
    public function reactivateSubscription(string $stripeSubId): StripeSubscription
    {
        $secret = (string) $this->settings->get('marketplace.stripe_secret_key');
        $client = new \Stripe\StripeClient($this->clientArgs($secret));
        return $client->subscriptions->update($stripeSubId, ['cancel_at_period_end' => false]);
    }

    public function retrieveSubscription(string $stripeSubId): StripeSubscription
    {
        $this->configure();
        return StripeSubscription::retrieve($stripeSubId);
    }

    /**
     * Itera assinaturas em lotes de `$limit` (máximo 100, cap do Stripe) a
     * partir de `$startingAfter`. O caller deve seguir paginando enquanto
     * `has_more` for true.
     */
    public function listSubscriptions(?string $startingAfter = null, int $limit = 100): \Stripe\Collection
    {
        $this->configure();
        $args = ['limit' => max(1, min(100, $limit))];
        if ($startingAfter) {
            $args['starting_after'] = $startingAfter;
        }
        return StripeSubscription::all($args);
    }

    /**
     * Garante que o produto tem Stripe Product + Price equivalentes ao
     * preço/ciclo/moeda locais. Devolve true quando o model local mudou.
     */
    public function syncStripePrice(Product $product): bool
    {
        if (!$product->isSubscription()) {
            return false;
        }
        if ((float) $product->price <= 0) {
            return false;
        }
        if (!$this->isEnabled()) {
            return false;
        }

        $this->configure();

        $changed = $this->ensureStripeProduct($product);

        $primaryInterval = $product->hasDualBilling()
            ? 'month'
            : ($product->billing_cycle === 'yearly' ? 'year' : 'month');
        if ($this->ensurePriceFor(
            $product,
            $product->stripe_price_id,
            (float) $product->price,
            $primaryInterval,
            function (?string $newId) use ($product) {
                $product->stripe_price_id = $newId;
            }
        )) {
            $changed = true;
        }

        if ($product->hasDualBilling()) {
            if ($this->ensurePriceFor(
                $product,
                $product->stripe_price_id_yearly,
                (float) $product->price_yearly,
                'year',
                function (?string $newId) use ($product) {
                    $product->stripe_price_id_yearly = $newId;
                }
            )) {
                $changed = true;
            }
        } elseif ($product->stripe_price_id_yearly) {
            try {
                StripePrice::update($product->stripe_price_id_yearly, ['active' => false]);
            } catch (\Throwable) {
            }
            $product->stripe_price_id_yearly = null;
            $changed = true;
        }

        return $changed;
    }

    /**
     * Upsert do Stripe Product espelhado pelo produto local. Devolve true
     * quando o model local mudou.
     */
    protected function ensureStripeProduct(Product $product): bool
    {
        if (!$product->stripe_product_id) {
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
     * Stripe Prices são imutáveis. Quando o Price atual diverge da tupla
     * desejada (amount, currency, interval), o antigo é desativado e um
     * novo é criado. Assinantes existentes continuam no Price antigo até
     * upgrade/downgrade explícito.
     */
    protected function ensurePriceFor(
        Product $product,
        ?string $currentPriceId,
        float $amountFloat,
        string $interval,
        callable $assign,
    ): bool {
        if ($amountFloat <= 0) {
            return false;
        }
        $currency = strtolower($this->currency->code());
        $amount   = $this->currency->toStripeAmount($amountFloat);

        $needsNew = empty($currentPriceId);
        if (!$needsNew) {
            try {
                $existing = StripePrice::retrieve($currentPriceId);
                $sameAmount   = (int) $existing->unit_amount === (int) $amount;
                $sameCurrency = strtolower((string) $existing->currency) === $currency;
                $sameInterval = ($existing->recurring->interval ?? null) === $interval;
                $isActive     = !empty($existing->active);
                if (!($sameAmount && $sameCurrency && $sameInterval && $isActive)) {
                    $needsNew = true;
                }
            } catch (\Throwable) {
                $needsNew = true;
            }
        }

        if (!$needsNew) {
            return false;
        }

        if ($currentPriceId) {
            try {
                StripePrice::update($currentPriceId, ['active' => false]);
            } catch (\Throwable) {
            }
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
        if (!$secret) {
            throw new \RuntimeException('Stripe webhook secret not configured');
        }
        return Webhook::constructEvent($payload, $signatureHeader, $secret);
    }

    public function publishableKey(): string
    {
        return (string) $this->settings->get('marketplace.stripe_publishable_key', '');
    }

    /**
     * Get-or-create idempotente de um Stripe Customer indexado por e-mail.
     */
    public function ensureCustomer(User $user): ?string
    {
        if (!$this->isEnabled()) {
            return null;
        }
        $this->configure();

        $email = $user->email;
        if (!$email) {
            return null;
        }

        $existing = StripeCustomer::all(['email' => $email, 'limit' => 1]);
        if (!empty($existing->data)) {
            return $existing->data[0]->id;
        }

        $customer = StripeCustomer::create([
            'email'    => $email,
            'name'     => $user->display_name,
            'metadata' => [
                'flarum_user_id' => (string) $user->id,
            ],
        ]);
        return $customer->id;
    }

    /**
     * Cria uma Subscription para um cliente legado migrado pelo admin.
     * `$trialEnd` é o timestamp UNIX em que o Stripe deve emitir a primeira fatura.
     *
     * @return array{stripe_subscription_id:string,stripe_customer_id:string,current_period_end:?int,status:string}|null
     */
    public function createMigrationSubscription(
        User $user,
        Product $product,
        ?int $trialEnd = null
    ): ?array {
        if (!$this->isEnabled()) {
            return null;
        }
        if (!$product->stripe_price_id) {
            throw new \RuntimeException("Produto '{$product->name}' não tem stripe_price_id configurado");
        }

        $this->configure();

        $customerId = $this->ensureCustomer($user);
        if (!$customerId) {
            return null;
        }

        $payload = [
            'customer' => $customerId,
            'items'    => [['price' => $product->stripe_price_id]],
            'metadata' => [
                'flarum_user_id' => (string) $user->id,
                'product_id'     => (string) $product->id,
                'created_via'    => 'admin_manual',
            ],
            'payment_behavior' => 'default_incomplete',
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
            'current_period_end'     => StripeCompat::periodEnd($sub) ?? $trialEnd,
            'status'                 => $sub->status,
        ];
    }
}
