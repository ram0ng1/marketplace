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
use Ramon\Marketplace\Service\TicketLinkSigner;

class ShowMyTicketController implements RequestHandlerInterface
{
    public function __construct(
        protected Config $config,
        protected TicketLinkSigner $signer,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $itemId = (int) ($request->getQueryParams()['orderItem'] ?? 0);
        $item = OrderItem::with('order', 'product')->find($itemId);
        if (! $item) throw new RouteNotFoundException();
        if ((int) $item->order->user_id !== (int) $actor->id) {
            throw new PermissionDeniedException();
        }

        if (! $item->product?->isUniquePerBuyer()) {
            return new JsonResponse([
                'error' => 'not_a_ticket',
                'message' => 'Esse pedido não é de pool unique_per_buyer.',
            ], 422);
        }

        $asset = DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();

        if (! $asset) {
            return new JsonResponse([
                'error'   => 'asset_not_ready',
                'message' => 'O ingresso ainda não foi reservado. Se o problema persistir, contate o vendedor.',
            ], 404);
        }

        if (! $asset->download_token) {
            $asset->download_token = bin2hex(random_bytes(32));
            $asset->save();
        }

        $base = rtrim((string) $this->config->url(), '/');
        $signed = $this->signer->sign($asset->download_token, $base, (int) $asset->id);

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
                'download_url' => $signed['url'],
                'expires_at'   => $signed['expires_at'],
                'ttl_seconds'  => $this->signer->ttlSeconds(),
            ],
        ]]);
    }
}
