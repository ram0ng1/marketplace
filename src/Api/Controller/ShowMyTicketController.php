<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\OrderItem;

/**
 * Endpoint autenticado que devolve os dados da "ticket" (asset claimed)
 * pro frontend renderizar a página /my/ticket/{itemId} com QR code.
 *
 * Diferente do /api/marketplace/asset/{token} (público, magic-link), aqui
 * exigimos sessão Flarum + ownership do order_item — é o admin/buyer
 * vendo a sua própria página de ingresso, não o link público em si.
 */
class ShowMyTicketController implements RequestHandlerInterface
{
    public function __construct(protected Config $config) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $itemId = (int) ($request->getQueryParams()['orderItem'] ?? 0);
        $item = OrderItem::with('order', 'product')->find($itemId);
        if (! $item) throw new RouteNotFoundException();
        if ($item->order->user_id !== $actor->id) {
            throw new PermissionDeniedException();
        }

        if (! $item->product?->isUniquePerBuyer()) {
            return new JsonResponse([
                'error' => 'not_a_ticket',
                'message' => 'Esse pedido não é de pool unique_per_buyer.',
            ], 422);
        }

        $asset = DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
        if (! $asset || ! $asset->download_token) {
            return new JsonResponse([
                'error' => 'asset_not_ready',
                'message' => 'O ingresso ainda não foi reservado. Aguarde alguns segundos e recarregue.',
            ], 404);
        }

        $base = rtrim((string) $this->config->url(), '/');
        $downloadUrl = $base . '/api/marketplace/asset?token=' . $asset->download_token;

        return new JsonResponse(['data' => [
            'order_item_id' => $item->id,
            'order_id'      => $item->order_id,
            'order_ref'     => $item->order->reference,
            'product_id'    => $item->product->id,
            'product_name'  => $item->product->name,
            'product_image' => $item->product->image,
            'asset' => [
                'filename'     => $asset->filename,
                'file_size'    => $asset->file_size,
                'mime_type'    => $asset->mime_type,
                'claimed_at'   => $asset->claimed_at?->toIso8601String(),
                'download_url' => $downloadUrl, // URL absoluta (pra QR + share)
            ],
        ]]);
    }
}
