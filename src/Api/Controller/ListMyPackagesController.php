<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\PackageRegistry;

class ListMyPackagesController implements RequestHandlerInterface
{
    public function __construct(protected PackageRegistry $registry) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        // Map license_key: se o item veio de uma subscription ativa, usa a key
        // da sub; se one-time, usa a key do próprio order_item.
        $subKeys = \Ramon\Marketplace\Subscription::where('user_id', $actor->id)
            ->whereNotNull('license_key')
            ->whereIn('status', [...\Ramon\Marketplace\Subscription::ACTIVE_STATUSES, ...\Ramon\Marketplace\Subscription::GRACE_STATUSES])
            ->pluck('license_key', 'product_id');

        $items = $this->registry->itemsForUser($actor)->map(function ($it) use ($subKeys) {
            $productId = $it->product_id;
            $licenseKey = $subKeys[$productId] ?? $it->license_key ?? null;
            $kind = isset($subKeys[$productId]) ? 'subscription' : 'one_time';

            return [
                'id'             => $it->id,
                'package_name'   => $it->product?->package_name,
                'product_name'   => $it->product?->name,
                'version'        => $it->product?->digital?->version,
                'version_updated_at' => $it->product?->digital?->version_updated_at?->toIso8601String(),
                'order_reference'=> $it->order?->reference,
                'purchased_at'   => $it->created_at?->toIso8601String(),
                'license_key'    => $licenseKey,
                'license_kind'   => $licenseKey ? $kind : null,
            ];
        });

        return new JsonResponse(['data' => $items]);
    }
}
