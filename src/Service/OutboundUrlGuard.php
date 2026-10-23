<?php

namespace Ramon\Marketplace\Service;

/**
 * Bloqueia SSRF contra IPs internos a partir de URLs de saída (customer-managed
 * `license_domain` é a fonte aqui — pouco confiável).
 *
 * Fluxo:
 *   1. Extrai e normaliza o host (lowercase, trailing dot, idn_to_ascii).
 *   2. Resolve via `gethostbynamel` + AAAA — TODOS os registros precisam
 *      estar fora das faixas privadas/reservadas. Um único IP RFC1918 derruba.
 *      Host que já é IP literal (inclusive `[v6]`) é checado sem DNS. Sem
 *      nenhum registro resolvido, falha fechado ("dns lookup failed").
 *   3. Devolve o IP escolhido (primeiro do conjunto resolvido) pra ser
 *      usado em `CURLOPT_RESOLVE`, defesa contra DNS rebinding entre
 *      check e request.
 *
 * Aplicar este guard antes de cada `curl_setopt_array` em qualquer caller
 * que aceita domínio do cliente (LicenseNotifier hoje; futuros webhooks
 * outbound depois). O caller DEVE fixar o IP devolvido via `CURLOPT_RESOLVE`
 * ({@see curlResolveLine()}) e desligar redirects; checar sem fixar deixa
 * aberto o DNS rebinding entre o check e a request.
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
        // IPv6 literal chega do parse_url entre colchetes (`[::1]`).
        if (str_starts_with($host, '[') && str_ends_with($host, ']')) {
            $host = substr($host, 1, -1);
        }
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

        $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : self::resolveAll($host);
        if ($ips === []) {
            throw new \RuntimeException('outbound: dns lookup failed');
        }

        foreach ($ips as $ip) {
            if (! self::isPublicIp($ip)) {
                throw new \RuntimeException('outbound: ip in blocked range');
            }
        }

        return ['host' => $host, 'ip' => $ips[0], 'port' => $port];
    }

    /**
     * Fora das faixas privadas/reservadas. O `FILTER_FLAG_NO_RES_RANGE` do PHP
     * cobre loopback, ULA (fc00::/7) e link-local, mas NÃO decodifica os prefixos
     * que EMBUTEM um IPv4 roteável pelo gateway/stack dual-stack — verificado no
     * PHP 8.3: `::ffff:0:0/96` (IPv4-mapped), `::/96` (IPv4-compat), NAT64
     * (64:ff9b::/96) e 6to4 (2002::/16) passam como públicos mesmo embutindo
     * 127.0.0.1 / 169.254.169.254 / RFC1918. Em todos eles o IPv4 embutido
     * também precisa ser público, senão `::ffff:127.0.0.1` vira SSRF a loopback
     * num socket dual-stack.
     */
    private static function isPublicIp(string $ip): bool
    {
        if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            return false;
        }

        $bin = @inet_pton($ip);
        if ($bin === false || strlen($bin) !== 16) {
            return true;
        }

        $embedded = null;
        if (substr($bin, 0, 12) === hex2bin('00000000000000000000ffff')) {
            // IPv4-mapped ::ffff:a.b.c.d
            $embedded = substr($bin, 12, 4);
        } elseif (substr($bin, 0, 12) === hex2bin('000000000000000000000000')) {
            // IPv4-compat ::a.b.c.d (:: e ::1 já caíram no filtro acima).
            $embedded = substr($bin, 12, 4);
        } elseif (substr($bin, 0, 12) === hex2bin('0064ff9b0000000000000000')) {
            $embedded = substr($bin, 12, 4);
        } elseif (substr($bin, 0, 2) === hex2bin('2002')) {
            $embedded = substr($bin, 2, 4);
        }
        if ($embedded === null) {
            return true;
        }

        $v4 = inet_ntop($embedded);

        return is_string($v4)
            && (bool) filter_var($v4, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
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
        // IPv6 vai entre colchetes, como o curl documenta para CURLOPT_RESOLVE.
        $ip = str_contains($inspected['ip'], ':') ? '['.$inspected['ip'].']' : $inspected['ip'];

        return $inspected['host'].':'.$inspected['port'].':'.$ip;
    }
}
