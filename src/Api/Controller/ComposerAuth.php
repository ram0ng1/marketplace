<?php

namespace Ramon\Marketplace\Api\Controller;

use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\PackageToken;

/**
 * Helper estático para autenticação das rotas Composer. Aceita duas formas:
 *
 *   • HTTP Basic: "Authorization: Basic base64(qualquer-coisa:TOKEN)"
 *   • HTTP Bearer: "Authorization: Bearer TOKEN"
 *
 * O TOKEN é o valor da coluna `token` da tabela marketplace_tokens.
 * Retorna o PackageToken ativo ou null quando não autenticado.
 */
class ComposerAuth
{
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

        // Lookup é por HASH — plaintext nunca toca o DB. Comparação direta
        // por equality em índice (sha256 hex), constant-time não é
        // necessário aqui pois o atacante já tem que adivinhar o input.
        $token = PackageToken::where('token_hash', PackageToken::hashToken($pass))
            ->whereNull('revoked_at')
            ->first();

        return $token?->user ? $token : null;
    }
}
