<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Resolve o IP do cliente respeitando a setting `marketplace.trust_forwarded_for`.
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider};
 * injete via construtor onde precisar.
 */
class ClientIp
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {
    }

    public function forRequest(ServerRequestInterface $request): string
    {
        $ip = $request->getAttribute('ipAddress');
        if (is_string($ip) && $ip !== '') {
            return $ip;
        }

        if ($this->trustForwardedHeaders()) {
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

    protected function trustForwardedHeaders(): bool
    {
        try {
            return (bool) $this->settings->get('marketplace.trust_forwarded_for', '0');
        } catch (\Throwable) {
            return false;
        }
    }

    protected static function isValidIp(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP) !== false;
    }
}
