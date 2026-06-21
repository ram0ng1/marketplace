<?php

namespace Ramon\Marketplace\Service\Invite;

use Flarum\Http\Exception\RouteNotFoundException;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\ProductInvite;

/**
 * Valida o token do convite recebido por query string e devolve o hash
 * pronto para o lookup transacional. Lança `RouteNotFoundException`
 * quando o token é malformado ou inexistente para não vazar a diferença
 * entre os dois.
 */
class InviteClaimGate
{
    public function resolveTokenHash(ServerRequestInterface $request): string
    {
        $token = trim((string) ($request->getQueryParams()['token'] ?? ''));
        if ($token === '' || strlen($token) < 16 || strlen($token) > 64) {
            throw new RouteNotFoundException();
        }
        $tokenHash = ProductInvite::hashToken($token);

        if (! ProductInvite::where('token_hash', $tokenHash)->exists()) {
            throw new RouteNotFoundException();
        }

        return $tokenHash;
    }

    public function obfuscateToken(ServerRequestInterface $request): string
    {
        $token = trim((string) ($request->getQueryParams()['token'] ?? ''));
        return $token === '' ? '' : (substr($token, 0, 8) . '…');
    }
}
