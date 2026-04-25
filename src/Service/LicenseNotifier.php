<?php

namespace Ramon\Marketplace\Service;

use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * Notifica (via HTTP push) o Flarum do cliente que a licença foi revogada
 * ou expirou. Dispara imediatamente — o cliente não precisa aguardar o
 * próximo ciclo de cache nem consulta periódica.
 *
 * O endpoint de destino segue a convenção:
 *   POST https://{license_domain}/api/{short_package}/license/revoke
 * onde {short_package} é a parte depois da `/` em `vendor/name`.
 *
 * Autenticação: HMAC-SHA256 com a própria license_key — só o cliente
 * (que tem a chave nas settings) consegue validar a assinatura.
 */
class LicenseNotifier
{
    public const CONNECT_TIMEOUT = 3;
    public const TIMEOUT         = 5;
    /** Tempo de bloqueio após push falhado — não tenta de novo até expirar. */
    public const FAILED_BACKOFF  = 3600;

    public function __construct(
        protected LoggerInterface $logger,
        protected CacheRepository $cache,
    ) {}

    /**
     * Último erro detalhado do push (pra debug na UI admin).
     */
    protected ?array $lastResult = null;

    public function lastResult(): ?array
    {
        return $this->lastResult;
    }

    /**
     * @param Subscription|OrderItem $record
     */
    public function notifyRevoked($record, string $reason = 'revoked'): bool
    {
        $domain      = (string) ($record->license_domain ?? '');
        $licenseKey  = (string) ($record->license_key    ?? '');
        $packageName = (string) ($record->product?->package_name ?? '');

        if ($domain === '' || $licenseKey === '' || $packageName === '') {
            $this->lastResult = ['ok' => false, 'error' => 'missing_data', 'domain' => $domain, 'package' => $packageName];
            return false;
        }

        // Backoff: se uma push pra esse mesmo (record + reason) falhou
        // recentemente, NÃO tenta de novo. Sem isso, o sync-licenses (cron
        // every minute) ficava martelando endpoints que retornam 404
        // (cliente sem o handler) e enchia o log de spam idêntico.
        $cacheKey = sprintf('mp.notify.failed.%s.%d.%s', $record->getTable(), $record->id, $reason);
        if ($this->cache->has($cacheKey)) {
            $this->lastResult = [
                'ok'    => false,
                'error' => 'backoff',
                'url'   => $this->buildUrl($domain, basename($packageName)),
                'hint'  => 'previous push failed; skipping until backoff expires',
            ];
            return false;
        }

        $shortPackage = basename($packageName);
        $url          = $this->buildUrl($domain, $shortPackage);
        $timestamp    = time();
        $signature    = hash_hmac('sha256', $packageName . '|' . $timestamp . '|' . $reason, $licenseKey);

        $payload = json_encode([
            'package'   => $packageName,
            'timestamp' => $timestamp,
            'reason'    => $reason,
            'signature' => $signature,
        ], JSON_UNESCAPED_SLASHES);

        try {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => $payload,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => self::CONNECT_TIMEOUT,
                CURLOPT_TIMEOUT        => self::TIMEOUT,
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_HTTPHEADER     => [
                    'Content-Type: application/json',
                    'Accept: application/json',
                ],
                CURLOPT_USERAGENT      => 'ramon-marketplace/1.0 license-notifier',
            ]);
            $body  = curl_exec($ch);
            $code  = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $error = curl_error($ch);
            curl_close($ch);

            $ok = is_string($body) && $code >= 200 && $code < 300;

            $this->lastResult = [
                'ok'      => $ok,
                'url'     => $url,
                'http'    => $code,
                'domain'  => $domain,
                'package' => $packageName,
                'error'   => $error !== '' ? $error : ($ok ? null : 'http_' . $code),
                'body'    => is_string($body) ? substr($body, 0, 300) : null,
            ];

            if ($ok) {
                $this->cache->forget($cacheKey);
                $this->logger->info('[license-notify] push ok', $this->lastResult);
            } else {
                // Bloqueia novas tentativas por FAILED_BACKOFF segundos.
                // Cliente que não tem o handler /license/revoke (ZIP antigo
                // sem o stub novo) só vai aceitar push depois de atualizar
                // o pacote — sem sentido marteleter a cada minuto.
                $this->cache->put($cacheKey, 1, self::FAILED_BACKOFF);
                $this->logger->info('[license-notify] push failed (backing off)', $this->lastResult);
            }
            return $ok;
        } catch (\Throwable $e) {
            $this->lastResult = ['ok' => false, 'url' => $url, 'error' => $e->getMessage(), 'domain' => $domain];
            $this->logger->warning('[license-notify] exception', $this->lastResult);
            return false;
        }
    }

    protected function buildUrl(string $domain, string $shortPackage): string
    {
        $scheme = str_contains($domain, '://') ? '' : 'https://';
        return rtrim($scheme . $domain, '/') . '/api/' . $shortPackage . '/license/revoke';
    }
}
