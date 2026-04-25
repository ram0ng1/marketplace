<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Subscription;

class ListMySubscriptionsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $subs = Subscription::with('product')
            ->where('user_id', $actor->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($s) => [
                'id'                   => $s->id,
                'product_id'           => $s->product_id,
                'product_name'         => $s->product?->name,
                'product_image'        => $s->product?->image,
                'product_type'         => $s->product?->type,
                'package_name'         => $s->product?->package_name,
                'billing_cycle'        => $s->product?->billing_cycle,
                'price'                => (float) ($s->product?->price ?? 0),
                'status'               => $s->status,
                'cancel_at_period_end' => (bool) $s->cancel_at_period_end,
                'current_period_end'   => $s->current_period_end?->toIso8601String(),
                'started_at'           => $s->started_at?->toIso8601String(),
                'ended_at'             => $s->ended_at?->toIso8601String(),
                'license_key'          => $s->license_key,
                'license_revoked_at'   => $s->license_revoked_at?->toIso8601String(),
                // Serviço (SaaS externo) não usa license_key — também não
                // tem o que regenerar. Regen é exclusivo de digital/composer.
                'can_regenerate'       => $s->license_revoked_at !== null
                                          && $s->hasAccess()
                                          && $s->product?->type !== 'service',
            ]);

        return new JsonResponse(['data' => $subs]);
    }
}
