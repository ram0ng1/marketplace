<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use GuzzleHttp\ClientInterface;
use Psr\Log\LoggerInterface;

/**
 * Conector OAuth do Stripe Connect (contas Standard) — espelha o GitHubOAuth.
 * O admin configura o client_id do app Connect (ca_…) uma vez; cada vendedor
 * conecta a própria conta pela área "Minha Loja". A troca do code devolve o
 * `stripe_user_id` (acct_…) da conta do vendedor, que guardamos no Seller para
 * usar como `destination` dos Transfers (a plataforma cobra e repassa —
 * separate charges & transfers). O access_token devolvido NÃO é persistido: os
 * repasses partem da conta plataforma, não precisam agir em nome do vendedor.
 */
class StripeConnectService
{
    protected const AUTHORIZE = 'https://connect.stripe.com/oauth/authorize';
    protected const TOKEN = 'https://connect.stripe.com/oauth/token';

    public function __construct(
        protected ClientInterface $http,
        protected SettingsRepositoryInterface $settings,
        protected LoggerInterface $logger,
    ) {}

    public function clientId(): string
    {
        return trim((string) $this->settings->get('marketplace.stripe_connect_client_id', ''));
    }

    protected function secretKey(): string
    {
        return trim((string) $this->settings->get('marketplace.stripe_secret_key', ''));
    }

    /** Connect exige o client_id (ca_…) e o secret da plataforma para a troca do code. */
    public function isConfigured(): bool
    {
        return $this->clientId() !== '' && $this->secretKey() !== '';
    }

    public function authorizeUrl(string $state, string $redirectUri): string
    {
        return self::AUTHORIZE . '?' . http_build_query([
            'response_type' => 'code',
            'client_id'     => $this->clientId(),
            'scope'         => 'read_write',
            'redirect_uri'  => $redirectUri,
            'state'         => $state,
            'stripe_user'   => ['business_type' => 'individual'],
        ]);
    }

    /**
     * Troca o `code` do callback pelo id da conta conectada (acct_…). O
     * client_secret aqui é o SECRET da plataforma (sk_…). Devolve null em
     * qualquer falha — o controller redireciona com erro.
     */
    public function exchangeCode(string $code): ?string
    {
        try {
            $response = $this->http->request('POST', self::TOKEN, [
                'headers'     => ['Accept' => 'application/json'],
                'form_params' => [
                    'client_secret' => $this->secretKey(),
                    'code'          => $code,
                    'grant_type'    => 'authorization_code',
                ],
                'http_errors' => false,
                'timeout'     => 30,
            ]);
            $data = json_decode((string) $response->getBody(), true);
            $acct = is_array($data) ? ($data['stripe_user_id'] ?? null) : null;

            return is_string($acct) && str_starts_with($acct, 'acct_') ? $acct : null;
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] stripe connect exchange failed: ' . $e->getMessage());

            return null;
        }
    }
}
