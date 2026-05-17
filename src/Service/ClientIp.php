<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ServerRequestInterface;

class ClientIp
{
    public static function resolve(ServerRequestInterface $request): string
    {
        $ip = $request->getAttribute('ipAddress');
        if (is_string($ip) && $ip !== '') {
            return $ip;
        }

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
