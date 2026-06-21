<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;

class AdjustDownloadController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $item = OrderItem::find($id);
        if (! $item) throw new RouteNotFoundException();
        if ($item->product_type !== 'digital') {
            return new JsonResponse(['error' => 'not_digital'], 422);
        }

        $body = (array) $request->getParsedBody();
        $action = $body['action'] ?? null;

        switch ($action) {
            case 'grant':
                $amount = max(1, (int) ($body['amount'] ?? 1));
                if ($item->download_limit === 0) {
                    return new JsonResponse(['error' => 'already_unlimited'], 422);
                }
                $item->download_limit += $amount;
                break;

            case 'reset':
                $item->download_count = 0;
                break;

            case 'set_limit':
                $item->download_limit = max(0, (int) ($body['limit'] ?? 0));
                break;

            case 'unlimited':
                $item->download_limit = 0;
                break;

            default:
                return new JsonResponse(['error' => 'invalid_action'], 422);
        }

        $item->save();

        return new JsonResponse(['data' => [
            'id'             => $item->id,
            'download_count' => $item->download_count,
            'download_limit' => $item->download_limit,
            'can_download'   => $item->canDownload(),
        ]]);
    }
}
