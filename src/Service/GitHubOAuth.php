<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use GuzzleHttp\ClientInterface;
use Psr\Log\LoggerInterface;

/**
 * Conexão OAuth com o GitHub (estilo fof/oauth), usada para autorizar a
 * leitura dos repositórios do admin e depois selecioná-los nos produtos.
 * O access token obtido é guardado em `marketplace.github_token` — a
 * mesma chave que o GitHubReleaseImporter usa — então a importação de
 * releases passa a funcionar com a conexão OAuth sem mudanças.
 */
class GitHubOAuth
{
    protected const AUTHORIZE = 'https://github.com/login/oauth/authorize';
    protected const TOKEN = 'https://github.com/login/oauth/access_token';
    protected const API = 'https://api.github.com';

    public function __construct(
        protected ClientInterface $http,
        protected SettingsRepositoryInterface $settings,
        protected LoggerInterface $logger,
        protected GitHubTokenStore $tokenStore,
    ) {}

    public function clientId(): string
    {
        return trim((string) $this->settings->get('marketplace.github_oauth_client_id', ''));
    }

    protected function clientSecret(): string
    {
        return trim((string) $this->settings->get('marketplace.github_oauth_client_secret', ''));
    }

    public function isConfigured(): bool
    {
        return $this->clientId() !== '' && $this->clientSecret() !== '';
    }

    public function token(): string
    {
        return $this->tokenStore->get();
    }

    public function connectedLogin(): string
    {
        return trim((string) $this->settings->get('marketplace.github_connected_login', ''));
    }

    public function authorizeUrl(string $state, string $redirectUri): string
    {
        return self::AUTHORIZE . '?' . http_build_query([
            'client_id'    => $this->clientId(),
            'redirect_uri' => $redirectUri,
            'scope'        => 'repo read:user',
            'state'        => $state,
            'allow_signup' => 'false',
        ]);
    }

    public function exchangeCode(string $code, string $redirectUri): ?string
    {
        try {
            $response = $this->http->request('POST', self::TOKEN, [
                'headers'     => ['Accept' => 'application/json', 'User-Agent' => 'marketplace'],
                'form_params' => [
                    'client_id'     => $this->clientId(),
                    'client_secret' => $this->clientSecret(),
                    'code'          => $code,
                    'redirect_uri'  => $redirectUri,
                ],
                'http_errors' => false,
                'timeout'     => 30,
            ]);
            $data = json_decode((string) $response->getBody(), true);
            $token = is_array($data) ? ($data['access_token'] ?? null) : null;
            return is_string($token) && $token !== '' ? $token : null;
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] github oauth exchange failed: ' . $e->getMessage());
            return null;
        }
    }

    public function viewerLogin(string $token): ?string
    {
        $r = $this->get('/user', $token);
        if (! $r) return null;
        $data = json_decode($r, true);
        return is_array($data) ? ($data['login'] ?? null) : null;
    }

    /**
     * @return array<int, array{full_name:string, private:bool}>
     */
    public function listRepos(string $token): array
    {
        $repos = [];
        $page = 1;
        while ($page <= 10) {
            $r = $this->get('/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member&page=' . $page, $token);
            if (! $r) break;
            $data = json_decode($r, true);
            if (! is_array($data) || empty($data)) break;
            foreach ($data as $repo) {
                if (! empty($repo['full_name'])) {
                    $repos[] = ['full_name' => (string) $repo['full_name'], 'private' => (bool) ($repo['private'] ?? false)];
                }
            }
            if (count($data) < 100) break;
            $page++;
        }
        return $repos;
    }

    public function persistConnection(string $token, ?string $login): void
    {
        $this->tokenStore->set($token);
        $this->settings->set('marketplace.github_connected_login', (string) ($login ?? ''));
    }

    public function disconnect(): void
    {
        $this->tokenStore->set('');
        $this->settings->set('marketplace.github_connected_login', '');
    }

    protected function get(string $path, string $token): ?string
    {
        try {
            $response = $this->http->request('GET', self::API . $path, [
                'headers' => [
                    'Accept'        => 'application/vnd.github+json',
                    'User-Agent'    => 'marketplace',
                    'Authorization' => 'Bearer ' . $token,
                ],
                'http_errors' => false,
                'timeout'     => 30,
            ]);
            if ($response->getStatusCode() < 200 || $response->getStatusCode() >= 300) {
                return null;
            }
            return (string) $response->getBody();
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] github api get failed: ' . $e->getMessage());
            return null;
        }
    }
}
