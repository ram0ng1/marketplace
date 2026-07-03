<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Collection;

/**
 * Remove uma coleção (o pivot cai por cascade; os produtos ficam intactos).
 * Admin-only.
 */
class DeleteCollectionController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        if ($id > 0) {
            Collection::query()->whereKey($id)->delete();
        }

        return new EmptyResponse(204);
    }
}
