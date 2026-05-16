<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\PackageToken;
use Ramon\Marketplace\Service\ClientIp;

class ComposerAuth
{
    public const DEV_DOMAIN_HINTS = ['localhost', '127.0.0.1', 'composer.local', ''];

    public static function resolveToken(ServerRequestInterface $request): ?PackageToken
    {
        $header = $request->getHeaderLine('Authorization');
        if (! $header) return null;

        $pass = null;

        if (stripos($header, 'Bearer ') === 0) {
            $pass = trim(substr($header, 7));
        } elseif (stripos($header, 'Basic ') === 0) {
            $raw = base64_decode(substr($header, 6)) ?: '';
            if (str_contains($raw, ':')) {
                [, $pass] = explode(':', $raw, 2);
            }
        }

        if (! $pass) return null;

        $token = PackageToken::where('token_hash', PackageToken::hashToken($pass))
            ->whereNull('revoked_at')
            ->first();

        if (! $token || ! $token->user) return null;

        if (! self::checkAndBindDomain($token, $request)) {
            return null;
        }

        return $token;
    }

    /**
     * Verifica/grava o bind do token a um domínio+IP. Comportamento:
     *  - Sem `bound_domain` setado → registra o domínio detectado da
     *    de dev podem usar o mesmo token).
     *
     * @return bool true se autenticação pode prosseguir, false se rejeitar.
     */
    protected static function checkAndBindDomain(PackageToken $token, ServerRequestInterface $request): bool
    {
        $domain = self::detectDomain($request);
        $ip     = ClientIp::resolve($request);
        $isDev  = self::isDevDomain($domain);

        if (! $token->bound_domain) {
            if (! $isDev && $domain !== '') {
                $token->bound_domain   = $domain;
                $token->bound_ip       = $ip ?: null;
                $token->first_used_at  = Carbon::now();
                $token->save();
            }
            return true;
        }

        if ($isDev) return true;

        if (strcasecmp($token->bound_domain, $domain) === 0) return true;

        return false;
    }

    protected static function detectDomain(ServerRequestInterface $request): string
    {
        $custom = $request->getHeaderLine('X-MP-Domain');
        if ($custom) return strtolower(trim($custom));

        return '';
    }

    protected static function isDevDomain(string $domain): bool
    {
        $d = strtolower($domain);
        if (in_array($d, self::DEV_DOMAIN_HINTS, true)) return true;
        if (preg_match('/\.(test|local|localhost)$/', $d)) return true;
        if (str_starts_with($d, 'ip:127.') || $d === 'ip:::1') return true;
        return false;
    }
}
