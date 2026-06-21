<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Response\TextResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\PackageRegistry;

class ComposerPackagesController implements RequestHandlerInterface
{
    public function __construct(
        protected PackageRegistry $registry,
        protected ComposerAuth $auth,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $token = $this->auth->resolveToken($request);
        if (! $token) {
            return new TextResponse('Unauthorized', 401, [
                'WWW-Authenticate' => 'Basic realm="Marketplace Composer"',
            ]);
        }

        $token->last_used_at = Carbon::now();
        $token->save();

        $payload = $this->registry->buildPackagesJson($token->user);

        return new JsonResponse($payload, 200, [
            'Cache-Control' => 'private, no-cache, must-revalidate',
        ], JSON_UNESCAPED_SLASHES);
    }
}
