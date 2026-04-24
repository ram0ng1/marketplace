<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Response\TextResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\PackageRegistry;

/**
 * GET /api/marketplace/composer/packages.json
 * Retorna o manifesto Composer com todos os pacotes disponíveis para o usuário.
 * Autenticação: HTTP Basic (qualquer username, password = token).
 */
class ComposerPackagesController implements RequestHandlerInterface
{
    public function __construct(protected PackageRegistry $registry) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $token = ComposerAuth::resolveToken($request);
        if (! $token) {
            return new TextResponse('Unauthorized', 401, [
                'WWW-Authenticate' => 'Basic realm="Marketplace Composer"',
            ]);
        }

        // atualiza last_used_at (assíncrono seria melhor, mas simples assim)
        $token->last_used_at = Carbon::now();
        $token->save();

        $payload = $this->registry->buildPackagesJson($token->user);

        return new JsonResponse($payload, 200, [
            'Cache-Control' => 'private, no-cache, must-revalidate',
        ], JSON_UNESCAPED_SLASHES);
    }
}
