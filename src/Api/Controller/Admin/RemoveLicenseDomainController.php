<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\LicenseDomain;

/**
 * DELETE /marketplace/admin/licenses/{key}/domains/{id}
 *
 * Remove o registro de um domínio. Use com cautela: cliente que estava
 * usando esse domínio terá próxima call /license/check rejeitada
 * (até bater no limite de novos cadastros).
 */
class RemoveLicenseDomainController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $key = (string) ($request->getQueryParams()['key'] ?? '');
        $id  = (int) ($request->getQueryParams()['id'] ?? 0);

        $domain = LicenseDomain::where('id', $id)
            ->where('license_key', $key)
            ->first();
        if (! $domain) throw new RouteNotFoundException();

        $domain->delete();

        return new JsonResponse(['data' => ['id' => $id, 'deleted' => true]]);
    }
}
