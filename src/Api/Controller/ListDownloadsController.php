<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\OrderItem;

class ListDownloadsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        // Pacotes Composer e serviços NÃO aparecem aqui —
        //   - Composer: entregue via `composer require` em /my/packages
        //   - Service: não tem arquivo, só acesso
        // Só produtos digitais "normais" (sem package_name, tipo digital) são baixáveis.
        $items = OrderItem::with('order', 'product.digital')
            ->whereHas('order', fn($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid'))
            ->where('product_type', 'digital')
            ->whereHas('product', fn($q) => $q
                ->whereNull('package_name')
                ->where('type', 'digital'))
            ->orderByDesc('id')
            ->get()
            ->map(fn($it) => [
                'id'             => $it->id,
                'product_id'     => $it->product_id,
                'product_name'   => $it->product?->name ?? $it->product_name,
                'product_type'   => $it->product_type,
                'product_image'  => $it->product?->image,
                'download_count' => $it->download_count,
                'download_limit' => $it->download_limit,
                'can_download'   => $it->product_type === 'digital' && $it->canDownload(),
                'order_id'       => $it->order_id,
                'order_reference'=> $it->order?->reference,
                // Fallback: usa data do pedido se o item não tiver created_at próprio
                'purchased_at'   => $it->created_at?->toIso8601String() ?? $it->order?->created_at?->toIso8601String(),
                'created_at'     => $it->created_at?->toIso8601String(),
                'version'        => $it->product?->digital?->version,
                'version_updated_at' => $it->product?->digital?->version_updated_at?->toIso8601String(),
            ]);

        return new JsonResponse(['data' => $items]);
    }
}
