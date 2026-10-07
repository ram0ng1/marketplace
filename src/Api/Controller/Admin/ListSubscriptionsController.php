<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Subscription;
use Ramon\Marketplace\Support\LikePattern;

class ListSubscriptionsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $query = Subscription::with('user', 'product')->orderByDesc('id');

        if (!empty($q['status']))      $query->where('status', $q['status']);
        if (!empty($q['product_id']))  $query->where('product_id', (int) $q['product_id']);
        if (!empty($q['user_id']))     $query->where('user_id', (int) $q['user_id']);
        if (($search = LikePattern::param($q)) !== '') {
            $s = LikePattern::contains($search);
            $query->where(fn ($w) => $w
                ->whereHas('user', fn ($u) => $u->where('username', 'like', $s)->orWhere('email', 'like', $s))
                ->orWhereHas('product', fn ($p) => $p->where('name', 'like', $s)->orWhere('package_name', 'like', $s)));
        }

        $limit  = min(200, max(1, (int) ($q['limit'] ?? 50)));
        $offset = max(0, (int) ($q['offset'] ?? 0));
        $total  = (clone $query)->count();

        $rows = $query->offset($offset)->limit($limit)->get()->map(fn ($s) => [
            'id'                     => $s->id,
            'user_id'                => $s->user_id,
            'username'               => $s->user?->username,
            'email'                  => $s->user?->email,
            'product_id'             => $s->product_id,
            'product_name'           => $s->product?->name,
            'package_name'           => $s->product?->package_name,
            'billing_cycle'          => $s->product?->billing_cycle,
            'status'                 => $s->status,
            'cancel_at_period_end'   => (bool) $s->cancel_at_period_end,
            'stripe_subscription_id' => $s->stripe_subscription_id,
            'current_period_end'     => $s->current_period_end?->toIso8601String(),
            'started_at'             => $s->started_at?->toIso8601String(),
            'ended_at'               => $s->ended_at?->toIso8601String(),
            'created_at'             => $s->created_at?->toIso8601String(),
        ]);

        return new JsonResponse(['data' => $rows, 'total' => $total]);
    }
}
