<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\PackageToken;
use Ramon\Marketplace\Service\ClientIp;

class ComposerAuth
{
    public const DEV_DOMAIN_HINTS = ['localhost', '127.0.0.1', '::1', 'composer.local'];

    public function __construct(
        protected ClientIp $clientIp,
    ) {
    }

    public function resolveToken(ServerRequestInterface $request): ?PackageToken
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

        if (! $this->checkAndBindDomain($token, $request)) {
            return null;
        }

        return $token;
    }

    /**
     * Verifica/grava o bind do token a um domínio+IP. Quando o token ainda
     * não tem `bound_domain`, persiste o primeiro domínio resolvido (que
     * não seja host de desenvolvimento). Quando já está vinculado, exige
     * domínio resolvido e match exato.
     *
     * @return bool true se autenticação pode prosseguir, false se rejeitar.
     */
    protected function checkAndBindDomain(PackageToken $token, ServerRequestInterface $request): bool
    {
        $domain = self::detectDomain($request);
        $ip     = $this->clientIp->forRequest($request);
        $isDev  = $domain !== '' && self::isDevDomain($domain);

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

        if ($domain === '') return false;

        return strcasecmp($token->bound_domain, $domain) === 0;
    }

    /**
     * Resolve o domínio do cliente, preferindo o cabeçalho explícito
     * `X-MP-Domain` (enviado pelo helper Composer da extensão) e caindo
     * para o `Host` da requisição quando o cabeçalho está ausente. String
     * vazia só ocorre quando nem o `Host` está presente — situação que o
     * caller trata como rejeição quando o token já tem bind.
     */
    protected static function detectDomain(ServerRequestInterface $request): string
    {
        $custom = $request->getHeaderLine('X-MP-Domain');
        if ($custom) return strtolower(trim($custom));

        $host = $request->getHeaderLine('Host');
        if (! $host) {
            $uriHost = $request->getUri()->getHost();
            if ($uriHost) $host = $uriHost;
        }
        if (! $host) return '';

        $host = strtolower(trim($host));
        $host = preg_replace('/:\d+$/', '', $host) ?? $host;

        return $host;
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
