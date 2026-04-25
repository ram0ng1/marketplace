<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Subscription;

/**
 * POST /api/marketplace/license/check
 * body: key=xxx&package=vendor/name&domain=site.com
 *
 * Público — extensão do cliente bate aqui periodicamente. Retorna se a
 * licença ainda é válida para o pacote especificado.
 *
 * **DOMAIN LOCK** (anti-extração): a primeira chamada com `domain` não-vazio
 * e não-localhost fixa o domínio na licença. Chamadas posteriores de
 * outro domínio retornam 403 `domain_mismatch` e o evento é logado.
 * Cliente que extrair a chave e tentar usar em outro servidor é
 * automaticamente rejeitado pelo marketplace, sem precisar de ação do admin.
 */
class CheckLicenseController implements RequestHandlerInterface
{
    /**
     * Domínios sempre permitidos (dev, staging, healthcheck local).
     * Não fixam o domínio na licença — várias máquinas dev podem usar.
     */
    protected const DEV_DOMAINS = [
        'localhost', '127.0.0.1', '::1', '0.0.0.0', '',
    ];

    /**
     * Limite de chamadas por chave em 1 hora. Cliente com cache funcional
     * faz 1-6 chamadas/hora (TTL 6h normal, 1h SaaS) — o limite é generoso
     * o bastante pra cobrir reinicializações + várias instâncias, mas
     * mata loops infinitos (1000+ req/segundo) na origem.
     */
    protected const MAX_PER_HOUR_PER_KEY = 30;

    /** Limite por IP em 1 hora — proteção adicional contra brute-force. */
    protected const MAX_PER_HOUR_PER_IP  = 600;

    public function __construct(
        protected LoggerInterface $logger,
        protected LicenseSigner $signer,
        protected CacheRepository $cache,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $body    = (array) $request->getParsedBody();
        $key     = trim((string) ($body['key']     ?? ''));
        $package = trim((string) ($body['package'] ?? ''));
        $domain  = strtolower(trim((string) ($body['domain']  ?? '')));

        // ── Rate limit ───────────────────────────────────────────────────
        // Por chave: 30/hora (~1 a cada 2min). Cliente em loop infinito
        // bate em segundos e para de saturar — 429 retorna SEM tocar no
        // banco, sem assinar resposta, sem qualquer trabalho pesado.
        if ($key !== '') {
            $keyBucket = 'mp.license.rl.k.' . substr(hash('sha256', $key), 0, 16);
            $keyHits = (int) $this->cache->get($keyBucket, 0);
            if ($keyHits >= self::MAX_PER_HOUR_PER_KEY) {
                // Loga uma vez por hora por chave — evita poluir log com
                // o mesmo loop. O proprio cache::has já filtra repetições.
                $logKey = 'mp.license.rl.k.logged.' . substr(hash('sha256', $key), 0, 16);
                if (! $this->cache->has($logKey)) {
                    $this->logger->warning('[marketplace] license/check rate-limited (per key)', [
                        'key_hint' => substr($key, 0, 12) . '…',
                        'hits'     => $keyHits,
                    ]);
                    $this->cache->put($logKey, 1, 3600);
                }
                return new JsonResponse(['error' => 'rate_limited'], 429);
            }
            $this->cache->put($keyBucket, $keyHits + 1, 3600);
        }

        // Por IP: 600/hora — cobre múltiplos clientes legítimos atrás de NAT.
        $ip = (string) ($request->getServerParams()['REMOTE_ADDR'] ?? 'unknown');
        $ipBucket = 'mp.license.rl.ip.' . substr(hash('sha256', $ip), 0, 16);
        $ipHits = (int) $this->cache->get($ipBucket, 0);
        if ($ipHits >= self::MAX_PER_HOUR_PER_IP) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($ipBucket, $ipHits + 1, 3600);

        if ($key === '') {
            return $this->respond(false, 'missing_key');
        }

        $sub = Subscription::with('product')->where('license_key', $key)->first();
        if ($sub) {
            return $this->checkSubscription($sub, $package, $domain);
        }

        $item = OrderItem::with('order', 'product')->where('license_key', $key)->first();
        if ($item) {
            return $this->checkOrderItem($item, $package, $domain);
        }

        return $this->respond(false, 'not_found');
    }

    protected function checkSubscription(Subscription $sub, string $package, string $domain): JsonResponse
    {
        // Domain-lock antes de qualquer outra checagem — chave usada em
        // outro domínio não passa, mesmo que esteja "ativa".
        if (! $this->checkDomainLock($sub, $domain, 'subscription')) {
            // Não retornamos `registered_domain` — quem extraiu a chave não
            // precisa saber em qual servidor ela está fixada. Cliente legítimo
            // pede pro admin liberar via "Permitir mudança de servidor".
            return $this->respond(false, 'domain_mismatch', ['kind' => 'subscription']);
        }
        $this->recordCheck($sub, $domain);

        if ($sub->license_revoked_at) {
            return $this->respond(false, 'revoked', ['kind' => 'subscription', 'package' => $sub->product?->package_name]);
        }

        if ($package !== '' && $sub->product?->package_name && $sub->product->package_name !== $package) {
            return $this->respond(false, 'package_mismatch');
        }

        $valid = in_array($sub->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true);
        $reason = match (true) {
            $sub->status === 'active'    => 'active',
            $sub->status === 'trialing'  => 'trialing',
            $sub->status === 'past_due'  => 'grace',
            $sub->status === 'cancelled' => 'sub_cancelled',
            $sub->status === 'unpaid'    => 'sub_unpaid',
            default                      => 'sub_' . $sub->status,
        };

        return $this->respond($valid, $reason, [
            'kind'                 => 'subscription',
            'package'              => $sub->product?->package_name,
            'expires_at'           => $sub->current_period_end?->toIso8601String(),
            'cancel_at_period_end' => (bool) $sub->cancel_at_period_end,
            'saas'                 => (bool) $sub->product?->isSaas(),
        ]);
    }

    protected function checkOrderItem(OrderItem $item, string $package, string $domain): JsonResponse
    {
        if (! $this->checkDomainLock($item, $domain, 'one_time')) {
            return $this->respond(false, 'domain_mismatch', ['kind' => 'one_time']);
        }
        $this->recordCheck($item, $domain);

        if ($item->license_revoked_at) {
            return $this->respond(false, 'revoked', ['kind' => 'one_time', 'package' => $item->product?->package_name]);
        }

        if ($package !== '' && $item->product?->package_name && $item->product->package_name !== $package) {
            return $this->respond(false, 'package_mismatch');
        }

        $paid = $item->order?->payment_status === 'paid';
        return $this->respond($paid, $paid ? 'paid' : 'not_paid', [
            'kind'    => 'one_time',
            'package' => $item->product?->package_name,
            'saas'    => (bool) $item->product?->isSaas(),
        ]);
    }

    /**
     * Aplica o domain-lock:
     *  - Se ainda não há domínio registrado e o request veio com um
     *    domínio "real" (não-dev), fixa.
     *  - Se já há domínio registrado e o request vem de um diferente
     *    (também não-dev), retorna false e loga a violação.
     *  - Domínios dev/local sempre passam (sem fixar nem violar).
     */
    protected function checkDomainLock($record, string $domain, string $kind): bool
    {
        // Domínio dev — sempre passa, sem alterar registro.
        if ($this->isDevDomain($domain)) return true;

        $registered = strtolower((string) ($record->license_domain ?? ''));

        // Sem domínio registrado ainda OU registrado é dev → permite
        // (vai gravar no recordCheck()).
        if ($registered === '' || $this->isDevDomain($registered)) return true;

        // Match exato → ok.
        if ($registered === $domain) return true;

        // Domain DIFERENTE — viola o lock. Loga e rejeita.
        $this->logger->warning('[marketplace] license domain mismatch', [
            'kind'              => $kind,
            'record_id'         => $record->id,
            'registered_domain' => $registered,
            'attempted_domain'  => $domain,
            'license_key_hint'  => substr((string) $record->license_key, 0, 12) . '…',
        ]);

        // Marca timestamp da última tentativa (campo já existe no model
        // como last_checked_at — registramos pra admin investigar).
        $record->last_checked_at = Carbon::now();
        $record->save();

        return false;
    }

    protected function isDevDomain(string $domain): bool
    {
        if (in_array($domain, self::DEV_DOMAINS, true)) return true;
        // *.test, *.local, *.localhost — convenções de dev.
        return (bool) preg_match('/\.(test|local|localhost)$/', $domain);
    }

    protected function recordCheck($record, string $domain): void
    {
        $record->last_checked_at = Carbon::now();
        // Só fixa o domínio na primeira chamada "real" (não-dev).
        if (! $this->isDevDomain($domain)
            && strlen($domain) <= 255
            && ($record->license_domain === null || $record->license_domain === '')) {
            $record->license_domain = $domain;
        }
        $record->save();
    }

    protected function respond(bool $valid, string $reason, array $extra = []): JsonResponse
    {
        // Payload "canônico" = JSON dos campos críticos, na ordem fixa.
        // O stub do cliente recompõe esse mesmo payload (mesma ordem) e
        // verifica a assinatura — qualquer diferença invalida. Isso mata
        // DNS poisoning / fake server: atacante não consegue forjar uma
        // resposta `valid:true` porque não tem a chave privada.
        $payload = json_encode(array_merge([
            'valid'      => $valid,
            'reason'     => $reason,
            'checked_at' => Carbon::now()->toIso8601String(),
        ], $extra), JSON_UNESCAPED_SLASHES);

        $signature = $this->signer->sign($payload);

        return new JsonResponse([
            'payload'   => $payload,
            'signature' => $signature,
        ]);
    }
}
