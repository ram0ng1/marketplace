<?php

namespace Ramon\Marketplace\Service;

/**
 * Bloqueia SSRF contra IPs internos a partir de URLs de saída (customer-managed
 * `license_domain` é a fonte aqui — pouco confiável).
 *
 * Fluxo:
 *   1. Extrai e normaliza o host (lowercase, trailing dot, idn_to_ascii).
 *   2. Resolve via `gethostbynamel` — TODOS os A-records precisam estar
 *      fora das faixas privadas/reservadas. Um único IP RFC1918 derruba.
 *   3. Devolve o IP escolhido (primeiro do conjunto resolvido) pra ser
 *      usado em `CURLOPT_RESOLVE`, defesa contra DNS rebinding entre
 *      check e request.
 *
 * Aplicar este guard antes de cada `curl_setopt_array` em qualquer caller
 * que aceita domínio do cliente (LicenseNotifier hoje; futuros webhooks
 * outbound depois).
 */
class OutboundUrlGuard
{
    /**
     * @return array{host: string, ip: string, port: int}
     * @throws \RuntimeException quando o host resolve pra faixa privada
     *                           ou DNS falha
     */
    public static function inspect(string $url): array
    {
        $parts = parse_url($url);
        if (! is_array($parts) || empty($parts['host'])) {
            throw new \RuntimeException('outbound: malformed url');
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        if ($scheme !== 'https' && $scheme !== 'http') {
            throw new \RuntimeException('outbound: scheme not allowed');
        }

        $host = rtrim(strtolower(rawurldecode((string) $parts['host'])), '.');
        if (function_exists('idn_to_ascii')) {
            $ascii = idn_to_ascii($host, IDNA_DEFAULT, INTL_IDNA_VARIANT_UTS46);
            if (is_string($ascii) && $ascii !== '') {
                $host = $ascii;
            }
        }

        if ($host === '' || $host === 'localhost') {
            throw new \RuntimeException('outbound: host blocked');
        }

        $port = (int) ($parts['port'] ?? ($scheme === 'https' ? 443 : 80));

        $ips = self::resolveAll($host);
        if ($ips === []) {
            throw new \RuntimeException('outbound: dns lookup failed');
        }

        foreach ($ips as $ip) {
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw new \RuntimeException('outbound: ip in blocked range');
            }
        }

        return ['host' => $host, 'ip' => $ips[0], 'port' => $port];
    }

    /**
     * @return list<string>
     */
    private static function resolveAll(string $host): array
    {
        $v4 = gethostbynamel($host);
        $v6 = [];
        if (function_exists('dns_get_record')) {
            $records = @dns_get_record($host, DNS_AAAA);
            if (is_array($records)) {
                foreach ($records as $r) {
                    if (! empty($r['ipv6'])) {
                        $v6[] = (string) $r['ipv6'];
                    }
                }
            }
        }
        $ips = array_merge(is_array($v4) ? $v4 : [], $v6);
        return array_values(array_unique(array_filter($ips, 'is_string')));
    }

    /**
     * Opção pra passar em `CURLOPT_RESOLVE` — pinning do par
     * host:port:ip pra eliminar segunda consulta DNS entre o guard
     * e a request real.
     *
     * @param array{host: string, ip: string, port: int} $inspected
     */
    public static function curlResolveLine(array $inspected): string
    {
        return $inspected['host'].':'.$inspected['port'].':'.$inspected['ip'];
    }
}
