<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;

/**
 * Lista (admin) só os produtos marcados como plano (`is_plan = true`). Endpoint
 * dedicado para a aba Planos não precisar baixar o catálogo inteiro de produtos
 * e filtrar no cliente. Devolve apenas os campos que a tela de planos usa.
 */
class ListPlansAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        /** @var \Illuminate\Support\Collection<int, Product> $plans */
        $plans = Product::query()
            ->where('is_plan', true)
            ->orderBy('price')
            ->get();

        $rows = array_map(fn (Product $p) => [
            'id'              => (int) $p->id,
            'name'            => $p->name,
            'slug'            => $p->slug,
            'price'           => (float) $p->price,
            'price_yearly'    => $p->getAttribute('price_yearly') !== null ? (float) $p->getAttribute('price_yearly') : null,
            'billing_cycle'   => $p->billing_cycle ?? 'one_time',
            'active'          => (bool) $p->active,
            'visibility'      => $p->visibility ?? 'public',
            'description'     => $p->description,
            'features'        => $p->features,
            'grants_group_id' => $p->getAttribute('grants_group_id') !== null ? (int) $p->getAttribute('grants_group_id') : null,
            'plan_webhook_url'=> $p->getAttribute('plan_webhook_url'),
            'plan_notify'     => (bool) $p->getAttribute('plan_notify'),
            'plan_notify_admin'  => (bool) $p->getAttribute('plan_notify_admin'),
            'plan_email_subject' => $p->getAttribute('plan_email_subject'),
            'plan_email_body'    => $p->getAttribute('plan_email_body'),
            'is_plan'         => true,
        ], $plans->all());

        return new JsonResponse(['data' => $rows]);
    }
}
