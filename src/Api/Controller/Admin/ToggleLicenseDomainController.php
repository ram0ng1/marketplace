<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\LicenseDomain;

class ToggleLicenseDomainController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $key = (string) ($request->getQueryParams()['key'] ?? '');
        $id  = (int) ($request->getQueryParams()['id'] ?? 0);
        $body = (array) $request->getParsedBody();

        $domain = LicenseDomain::where('id', $id)
            ->where('license_key', $key)
            ->first();
        if (! $domain) throw new RouteNotFoundException();

        $blocked = filter_var($body['blocked'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $domain->blocked = $blocked;
        $domain->save();

        return new JsonResponse(['data' => [
            'id'      => $domain->id,
            'blocked' => $domain->blocked,
        ]]);
    }
}
