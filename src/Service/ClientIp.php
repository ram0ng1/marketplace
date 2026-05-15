<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Resolve o IP do cliente. **Confia exclusivamente** no attribute
 * `ipAddress` populado pelo middleware `Flarum\Http\Middleware\ProcessIp`,
 * que respeita a config `trustedProxies` do config.php.
 *
 * Headers spoofáveis (`X-Forwarded-For`, `CF-Connecting-IP`, `X-Real-IP`)
 * NÃO são consultados em runtime normal. Eles só viram fallback se o
 * admin marcar `marketplace.trust_forwarded_for=1` E o operator tiver
 * configurado `trustedProxies` corretamente — opt-in explícito porque
 * sem `trustedProxies` o atacante simplesmente envia o header e spoofa
 * o IP usado em rate-limit, telemetria, anti-pirataria e GDPR export.
 *
 * O fallback final é REMOTE_ADDR (que para forums atrás de proxy será o
 * proxy IP, não o cliente — comportamento correto quando trustedProxies
 * não está configurado).
 */
class ClientIp
{
    public static function resolve(ServerRequestInterface $request): string
    {
        // 1. Caminho seguro: ProcessIp já aplicou trustedProxies.
        $ip = $request->getAttribute('ipAddress');
        if (is_string($ip) && $ip !== '') {
            return $ip;
        }

        // 2. Fallback opt-in. Só ativa se o admin explicitamente confiar
        // nos headers. Sem isso, retornamos o REMOTE_ADDR cru (que pode
        // ser o proxy, e o operator deve configurar trustedProxies).
        if (self::trustForwardedHeaders()) {
            $xff = $request->getHeaderLine('X-Forwarded-For');
            if ($xff !== '') {
                $first = trim(explode(',', $xff)[0] ?? '');
                if ($first !== '' && self::isValidIp($first)) {
                    return $first;
                }
            }
            $cf = $request->getHeaderLine('CF-Connecting-IP');
            if ($cf !== '' && self::isValidIp($cf)) {
                return $cf;
            }
            $real = $request->getHeaderLine('X-Real-IP');
            if ($real !== '' && self::isValidIp($real)) {
                return $real;
            }
        }

        // 3. REMOTE_ADDR cru — fallback final.
        $server = $request->getServerParams();
        $remote = (string) ($server['REMOTE_ADDR'] ?? '');
        return $remote !== '' ? $remote : 'unknown';
    }

    protected static function trustForwardedHeaders(): bool
    {
        try {
            /** @var SettingsRepositoryInterface $settings */
            $settings = resolve(SettingsRepositoryInterface::class);
            return (bool) $settings->get('marketplace.trust_forwarded_for', '0');
        } catch (\Throwable) {
            return false;
        }
    }

    protected static function isValidIp(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP) !== false;
    }
}
