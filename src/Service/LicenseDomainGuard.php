<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\LicenseTelemetry;

/**
 * Camada 5 — controle multi-domínio com limite configurável (default 3).
 *
 * Substitui o `license_domain` único por um pool de até N domínios:
 *   - Primeira chamada de cada domínio "real" (não-dev) tenta inserir.
 *   - Se já há N domínios autorizados, a tentativa é rejeitada e logada.
 *   - Admin pode bloquear/desbloquear/whitelist via painel.
 *   - Mesma key aparecendo em > N domínios em janela curta = sinal de
 *     vazamento → admin é alertado e pode revogar a licença.
 */
class LicenseDomainGuard
{
    /** Sempre passam, não fixam, não contam pro limite. */
    public const DEV_DOMAINS = ['localhost', '127.0.0.1', '::1', '0.0.0.0', ''];

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected LoggerInterface $logger,
    ) {}

    public function maxDomainsPerLicense(): int
    {
        return max(1, (int) $this->settings->get('marketplace.license_max_domains', '3'));
    }

    /** Janela em horas pra contar domínios "novos" como suspeitos. */
    public function suspiciousWindowHours(): int
    {
        return max(1, (int) $this->settings->get('marketplace.license_suspicious_window_h', '24'));
    }

    public function isDevDomain(string $domain): bool
    {
        $domain = self::normalizeDomain($domain);
        if (in_array($domain, self::DEV_DOMAINS, true)) return true;
        return (bool) preg_match('/\.(test|local|localhost)$/', $domain);
    }

    /**
     * Normaliza domínio pra forma canônica (lowercase + IDN → Punycode).
     * Sem isso, confusables Unicode (`аpple.com` Cyrillic) passam a regex
     * ASCII de `isValidHostname` quando vêm pré-codados em `xn--*` mas
     * casam bucket de outro tenant — risco de cross-tenant em IDN.
     */
    public static function normalizeDomain(string $domain): string
    {
        $domain = strtolower(trim($domain));
        if ($domain === '') return '';
        if (function_exists('idn_to_ascii')) {
            // INTL_IDNA_VARIANT_UTS46 + non-transitional + STD3 — RFC 5891
            // compliant. Falha → string vazia, que vai falhar a regex de
            // hostname.
            $ascii = @idn_to_ascii(
                $domain,
                IDNA_NONTRANSITIONAL_TO_ASCII | IDNA_USE_STD3_RULES,
                INTL_IDNA_VARIANT_UTS46
            );
            if (is_string($ascii) && $ascii !== '') return $ascii;
        }
        return $domain;
    }

    /**
     * Aceita apenas hostname "limpo" — sem scheme, userinfo, porta, path
     * ou caracteres de espaço/controle. IPv4 só se for endereço público
     * (rejeita loopback/RFC1918/link-local).
     *
     * Defesa contra SSRF: o domínio cru entra no `curl_exec` em
     * LicenseNotifier; valores como "gopher://10.0.0.5:6379/..." ou
     * "http://169.254.169.254/" não podem ser persistidos.
     */
    public static function isValidHostname(string $domain): bool
    {
        if ($domain === '' || strlen($domain) > 253) return false;
        if (preg_match('/[\s@\/\\\\\x00]/', $domain)) return false;
        if (str_contains($domain, '://')) return false;
        if (str_contains($domain, ':')) return false;

        if (filter_var($domain, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            return filter_var(
                $domain,
                FILTER_VALIDATE_IP,
                FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
            ) !== false;
        }

        return (bool) preg_match(
            '/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/',
            $domain
        );
    }

    /**
     * Tenta autorizar `$domain` para `$licenseKey`. Retorna:
     *   ['allowed' => bool, 'reason' => string, 'count' => int]
     *
     * Casos:
     *   - 'dev'              → sempre allowed=true (não conta)
     *   - 'existing'         → domínio já autorizado, allowed=true
     *   - 'blocked'          → admin bloqueou esse domínio, allowed=false
     *   - 'newly_authorized' → primeiro uso, dentro do limite, registra
     *   - 'limit_exceeded'   → tentou novo domínio mas já tem N autorizados
     */
    public function authorize(string $licenseKey, string $domain, ?string $ip = null): array
    {
        // normalizeDomain aplica IDN → Punycode + lowercase canonical
        // antes de qualquer lookup ou armazenamento. Garante que
        // `аpple.com` (Cyrillic) e `apple.com` (Latin) sejam buckets
        // diferentes em vez de colidirem por confusable.
        $domain = self::normalizeDomain($domain);

        if ($this->isDevDomain($domain)) {
            return ['allowed' => true, 'reason' => 'dev', 'count' => 0];
        }

        if (! self::isValidHostname($domain)) {
            $this->logger->warning('[marketplace] license domain rejected (invalid hostname)', [
                'key_hint'  => substr($licenseKey, 0, 12) . '…',
                'attempted' => substr($domain, 0, 200),
                'ip'        => $ip,
            ]);
            return ['allowed' => false, 'reason' => 'invalid_domain', 'count' => 0];
        }

        $existing = LicenseDomain::where('license_key', $licenseKey)
            ->where('domain', $domain)
            ->first();

        if ($existing) {
            if ($existing->blocked) {
                return ['allowed' => false, 'reason' => 'blocked', 'count' => 0];
            }
            $existing->last_ip = $ip;
            $existing->last_seen_at = Carbon::now();
            $existing->check_count = ($existing->check_count ?? 0) + 1;
            $existing->save();
            return [
                'allowed' => true,
                'reason'  => 'existing',
                'count'   => LicenseDomain::where('license_key', $licenseKey)->where('blocked', false)->count(),
            ];
        }

        // Domínio NOVO: aplica o limite (descontando blocked).
        $activeCount = LicenseDomain::where('license_key', $licenseKey)
            ->where('blocked', false)
            ->count();
        $max = $this->maxDomainsPerLicense();

        if ($activeCount >= $max) {
            $this->logger->warning('[marketplace] license domain limit exceeded', [
                'key_hint'    => substr($licenseKey, 0, 12) . '…',
                'attempted'   => $domain,
                'limit'       => $max,
                'active'      => $activeCount,
            ]);
            return ['allowed' => false, 'reason' => 'limit_exceeded', 'count' => $activeCount];
        }

        // Cabe — registra como auto.
        $now = Carbon::now();
        LicenseDomain::create([
            'license_key'   => $licenseKey,
            'domain'        => $domain,
            'source'        => 'auto',
            'blocked'       => false,
            'first_ip'      => $ip,
            'last_ip'       => $ip,
            'first_seen_at' => $now,
            'last_seen_at'  => $now,
            'check_count'   => 1,
        ]);

        return [
            'allowed' => true,
            'reason'  => 'newly_authorized',
            'count'   => $activeCount + 1,
        ];
    }

    /** Se em < window_h surgiram > max domínios, sinal de vazamento. */
    public function detectsLeak(string $licenseKey): bool
    {
        $cutoff = Carbon::now()->subHours($this->suspiciousWindowHours());
        $recent = LicenseDomain::where('license_key', $licenseKey)
            ->where('first_seen_at', '>=', $cutoff)
            ->count();
        return $recent > $this->maxDomainsPerLicense();
    }

    public function recordTelemetry(array $params): void
    {
        try {
            LicenseTelemetry::create([
                'license_key_hint' => isset($params['license_key'])
                    ? LicenseTelemetry::hint((string) $params['license_key'])
                    : '',
                'domain'           => $params['domain']        ?? null,
                // GDPR data minimization (CLAUDE.md §30): grava só IP/24 (IPv4)
                // ou /48 (IPv6). Mantém utilidade pra detecção de anomalia
                // (correlação geográfica/AS) sem identificar host único.
                'ip'               => LicenseTelemetry::truncateIp($params['ip'] ?? null),
                'user_agent'       => substr((string) ($params['user_agent']     ?? ''), 0, 512),
                'php_version'      => substr((string) ($params['php_version']    ?? ''), 0, 32),
                'flarum_version'   => substr((string) ($params['flarum_version'] ?? ''), 0, 32),
                'package'          => substr((string) ($params['package']        ?? ''), 0, 200),
                'result'           => $params['result']        ?? null,
                'recorded_at'      => Carbon::now(),
            ]);
        } catch (\Throwable $e) {
            // Telemetria não pode quebrar o fluxo principal.
            $this->logger->warning('[marketplace] telemetry write failed: ' . $e->getMessage());
        }
    }
}
