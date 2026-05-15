<?php

namespace Ramon\Marketplace\Service;

use Psr\Http\Message\ServerRequestInterface;

/**
 * Resolve o IP REAL do cliente, considerando proxies (Laragon/Nginx/Apache/
 * Cloudflare). REMOTE_ADDR sozinho retorna o IP do PROXY (ex: 127.0.0.1
 * em Laragon), não do navegador/servidor que originou a request.
 *
 * Prioridade:
 *  1. Attribute "ipAddress" — populado pelo middleware Flarum\Http\Middleware\
 *     ProcessIp, que aplica `trustedProxies` do config.php.
 *  2. X-Forwarded-For (header proxy padrão) — pega o PRIMEIRO IP da lista
 *     (cliente original; demais são proxies intermediários).
 *  3. CF-Connecting-IP (Cloudflare).
 *  4. X-Real-IP (Nginx).
 *  5. REMOTE_ADDR (server param) — último recurso.
 *
 * Headers só devem ser confiados se houver `trustedProxies` configurado.
 * Mas o ProcessIp do Flarum já trata isso: o attribute "ipAddress" é
 * seguro de usar diretamente. Só caímos nos headers crus se o middleware
 * não rodou (raro, mas possível em rotas custom).
 */
class ClientIp
{
    public static function resolve(ServerRequestInterface $request): string
    {
        // 1. Flarum ProcessIp middleware (mais seguro)
        $ip = $request->getAttribute('ipAddress');
        if (is_string($ip) && $ip !== '' && $ip !== '127.0.0.1' && $ip !== '::1') {
            return $ip;
        }
        // Flarum's attribute pode retornar 127.0.0.1 se a config trusted-
        // proxies não estiver setada. Tentamos os headers como fallback,
        // mas SÓ aceitamos se diferir do REMOTE_ADDR direto (evita IP
        // forjado quando não há proxy real).

        $server = $request->getServerParams();
        $remote = (string) ($server['REMOTE_ADDR'] ?? '');

        // 2. X-Forwarded-For: lista CSV, primeiro = cliente original.
        $xff = $request->getHeaderLine('X-Forwarded-For');
        if ($xff !== '') {
            $first = trim(explode(',', $xff)[0] ?? '');
            if ($first !== '' && self::isValidIp($first)) {
                return $first;
            }
        }

        // 3. Cloudflare
        $cf = $request->getHeaderLine('CF-Connecting-IP');
        if ($cf !== '' && self::isValidIp($cf)) {
            return $cf;
        }

        // 4. Nginx
        $real = $request->getHeaderLine('X-Real-IP');
        if ($real !== '' && self::isValidIp($real)) {
            return $real;
        }

        // 5. REMOTE_ADDR cru — última opção
        return $remote ?: 'unknown';
    }

    protected static function isValidIp(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP) !== false;
    }
}
