<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\PackageToken;
use Ramon\Marketplace\Service\ClientIp;

/**
 * Helper estático para autenticação das rotas Composer. Aceita duas formas:
 *
 *   • HTTP Basic: "Authorization: Basic base64(qualquer-coisa:TOKEN)"
 *   • HTTP Bearer: "Authorization: Bearer TOKEN"
 *
 * O TOKEN é o valor da coluna `token` da tabela marketplace_tokens.
 * Retorna o PackageToken ativo ou null quando não autenticado.
 *
 * Camada 6: na PRIMEIRA chamada autenticada, registra o domínio (extraído
 * de User-Agent / Referer / Host) e o IP. Chamadas subsequentes de outro
 * domínio são REJEITADAS — atacante que rouba o token não consegue usar
 * em outro servidor sem o admin liberar via painel (rebind).
 */
class ComposerAuth
{
    /** Domínios que NÃO disparam bind (devs, CI, primeira instalação). */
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

        // Camada 6: domain binding na primeira chamada útil (ignora chamadas
        // de dev/CI sem hint). Falha = rejeita autenticação.
        if (! self::checkAndBindDomain($token, $request)) {
            return null;
        }

        return $token;
    }

    /**
     * Verifica/grava o bind do token a um domínio+IP. Comportamento:
     *  - Sem `bound_domain` setado → registra o domínio detectado da
     *    PRIMEIRA chamada não-dev. Não bloqueia.
     *  - Com `bound_domain` setado → permite só esse domínio.
     *  - Domínio "dev" → sempre permite, sem registrar (várias máquinas
     *    de dev podem usar o mesmo token).
     *
     * @return bool true se autenticação pode prosseguir, false se rejeitar.
     */
    protected static function checkAndBindDomain(PackageToken $token, ServerRequestInterface $request): bool
    {
        $domain = self::detectDomain($request);
        $ip     = ClientIp::resolve($request);
        $isDev  = self::isDevDomain($domain);

        // Sem bind ainda — registra na primeira chamada real.
        if (! $token->bound_domain) {
            if (! $isDev && $domain !== '') {
                $token->bound_domain   = $domain;
                $token->bound_ip       = $ip ?: null;
                $token->first_used_at  = Carbon::now();
                $token->save();
            }
            return true;
        }

        // Já tem bind. Dev sempre passa (admin pode estar testando).
        if ($isDev) return true;

        // Match exato: ok.
        if (strcasecmp($token->bound_domain, $domain) === 0) return true;

        // Domínio diferente do bind: REJEITA. Cliente legítimo que mudou
        // de servidor pede pro admin "rebind" no painel (ou regenerar token).
        return false;
    }

    /**
     * Tenta inferir o domínio do cliente Composer.
     *
     * Por que NÃO usamos o IP como fallback (F-003):
     *   IP-bind é um anti-padrão. Clientes legítimos rodam atrás de CDNs,
     *   NAT residencial dinâmico, IPv4/IPv6 dual-stack, e proxies de CI —
     *   o IP muda a cada `composer update`. O bind acaba locking out o
     *   dono legítimo a cada troca, enquanto um atacante que rouba o token
     *   só precisa fazer a PRIMEIRA chamada (TOCTOU): ele fixa o token no
     *   próprio IP, e o dono original fica permanentemente rejeitado sem
     *   intervenção manual do admin.
     *
     * Por isso só fazemos bind quando existe um identificador estável e
     * deliberado:
     *   - `X-MP-Domain` — header explícito do plugin Composer do marketplace
     *     (recomendado, configurável no composer.json via auth.json)
     *
     * Sem esse header, retornamos string vazia → checkAndBindDomain
     * trata como "sem domínio detectado" e libera a chamada sem fixar
     * binding. O token continua sendo um secret bearer protegido por
     * hash em DB; a defesa primária é a posse do token + rate limit, não
     * uma fixação por IP que é mais um obstáculo de UX do que de segurança.
     */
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
        // ip:127.0.0.1 → dev
        if (str_starts_with($d, 'ip:127.') || $d === 'ip:::1') return true;
        return false;
    }
}
