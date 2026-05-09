<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\PackageRegistry;
use Ramon\Marketplace\Subscription;

class ListMyPackagesController implements RequestHandlerInterface
{
    public function __construct(
        protected PackageRegistry $registry,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        // Índice product_id → Subscription ativa do usuário. Se o produto
        // tem uma sub ativa, a licença que vale é a dela — mesmo que o
        // order_item tenha uma chave legada.
        $subs = Subscription::with('product')
            ->where('user_id', $actor->id)
            ->whereIn('status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
            ->get()
            ->keyBy('product_id');

        $allowSelfRegen = (bool) $this->settings->get('marketplace.allow_self_regenerate', '1');

        $items = $this->registry->itemsForUser($actor)->map(function ($it) use ($subs, $allowSelfRegen) {
            $sub = $subs[$it->product_id] ?? null;

            if ($sub) {
                $licenseKey       = $sub->license_key;
                $licenseRevokedAt = $sub->license_revoked_at;
                $licenseScope     = 'subscription';
                $licenseId        = $sub->id;
                $canRegenerate    = $sub->license_revoked_at !== null
                    && $sub->hasAccess()
                    && ! $sub->revoked_by_admin
                    && $allowSelfRegen;
            } else {
                $licenseKey       = $it->license_key;
                $licenseRevokedAt = $it->license_revoked_at;
                $licenseScope     = 'one_time';
                $licenseId        = $it->id;
                $canRegenerate    = $it->license_revoked_at !== null
                    && $it->order?->payment_status === 'paid'
                    && ! $it->revoked_by_admin
                    && $allowSelfRegen;
            }

            return [
                'id'                 => $it->id,
                'package_name'       => $it->product?->package_name,
                'product_name'       => $it->product?->name,
                'product_type'       => $it->product?->type,
                'product_image'      => $it->product?->image,
                'billing_cycle'      => $it->product?->billing_cycle ?? 'one_time',
                'version'            => $it->product?->digital?->version,
                'version_updated_at' => $it->product?->digital?->version_updated_at?->toIso8601String(),
                'order_reference'    => $it->order?->reference,
                'purchased_at'       => $it->created_at?->toIso8601String(),
                'license_key'        => $licenseKey,
                'license_kind'       => $licenseKey ? $licenseScope : null,
                'license_scope'      => $licenseScope,
                'license_id'         => $licenseId,
                'license_revoked_at' => $licenseRevokedAt?->toIso8601String(),
                'can_regenerate'     => $canRegenerate,
            ];
        });

        return new JsonResponse(['data' => $items]);
    }
}
