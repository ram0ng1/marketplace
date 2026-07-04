<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;

/**
 * Instala/atualiza o webhook do GitHub no repositório de um produto composer,
 * automaticamente — dispensa o cadastro manual em Settings → Webhooks. Usa o
 * token OAuth do VENDEDOR (produto de vendedor) ou o global (produto do admin),
 * cujo escopo `repo` cobre a gestão de hooks, e assina com o secret próprio do
 * produto. Guarda o id do hook para atualizar (novo secret ao rotacionar) ou
 * remover depois sem duplicar.
 */
class GithubWebhookInstaller
{
    public function __construct(
        protected GitHubOAuth $oauth,
        protected Config $config,
        protected TokenCipher $cipher,
        protected LoggerInterface $logger,
    ) {}

    public function payloadUrl(): string
    {
        return rtrim((string) $this->config->url(), '/') . '/api/marketplace/github/webhook';
    }

    /** Secret próprio do produto, gerado sob demanda; null se não é composer/sem repo. */
    public function ensureSecret(Product $product): ?string
    {
        if ($this->repo($product) === null) {
            return null;
        }
        $secret = (string) $product->getAttribute('github_webhook_secret');
        if ($secret === '') {
            $secret = bin2hex(random_bytes(20));
            $product->setAttribute('github_webhook_secret', $secret);
            $product->save();
        }

        return $secret;
    }

    public function isInstalled(Product $product): bool
    {
        return $product->getAttribute('github_webhook_id') !== null;
    }

    /**
     * @return array{installed:bool, hook_id?:int, action?:string, error?:string}
     */
    public function install(Product $product): array
    {
        $repo = $this->repo($product);
        if ($repo === null) {
            return ['installed' => false, 'error' => 'no_repo'];
        }
        [$owner, $name] = $repo;

        $token = $this->tokenFor($product);
        if ($token === '') {
            return ['installed' => false, 'error' => 'not_connected'];
        }

        $secret = (string) $this->ensureSecret($product);
        $existing = $product->getAttribute('github_webhook_id');
        $existingId = $existing !== null ? (int) $existing : null;

        $result = $this->oauth->ensureRepoWebhook($token, $owner, $name, $this->payloadUrl(), $secret, $existingId);
        if ($result === null) {
            return ['installed' => false, 'error' => 'install_failed'];
        }

        $product->setAttribute('github_webhook_id', $result['id']);
        $product->save();

        return ['installed' => true, 'hook_id' => $result['id'], 'action' => $result['action']];
    }

    /** Remove o hook do GitHub (best-effort) e limpa o id local. */
    public function uninstall(Product $product): void
    {
        $repo = $this->repo($product);
        $existing = $product->getAttribute('github_webhook_id');
        if ($repo !== null && $existing !== null) {
            [$owner, $name] = $repo;
            $token = $this->tokenFor($product);
            if ($token !== '') {
                $this->oauth->deleteRepoWebhook($token, $owner, $name, (int) $existing);
            }
        }
        $product->setAttribute('github_webhook_id', null);
        $product->save();
    }

    /**
     * @return array{0:string, 1:string}|null [owner, repo]
     */
    protected function repo(Product $product): ?array
    {
        if (! $product->isComposer()) {
            return null;
        }
        $repo = trim((string) $product->getAttribute('github_repo'));
        $repo = (string) preg_replace('#^https?://github\.com/#i', '', $repo);
        $repo = (string) preg_replace('#\.git$#', '', $repo);
        $parts = explode('/', trim($repo, '/'));
        if (count($parts) !== 2) {
            return null;
        }
        [$owner, $name] = $parts;
        if (! preg_match('/^[A-Za-z0-9._-]+$/', $owner) || ! preg_match('/^[A-Za-z0-9._-]+$/', $name)) {
            return null;
        }

        return [$owner, $name];
    }

    /** Token do vendedor dono do produto (decifrado) ou o global do admin. */
    protected function tokenFor(Product $product): string
    {
        $sellerId = $product->getAttribute('seller_id');
        if ($sellerId !== null) {
            $seller = Seller::query()->find($sellerId);
            if ($seller !== null) {
                $token = $this->cipher->decrypt((string) $seller->getAttribute('github_token'));
                if ($token !== '') {
                    return $token;
                }
            }
        }

        return $this->oauth->token();
    }
}
