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
            'plan_group_ids'  => self::intIds($p->getAttribute('plan_group_ids')),
            'plan_webhook_url'=> $p->getAttribute('plan_webhook_url'),
            'plan_webhook_secret' => $p->getAttribute('plan_webhook_secret'),
            'plan_webhook_events' => is_array($p->getAttribute('plan_webhook_events')) ? array_values($p->getAttribute('plan_webhook_events')) : [],
            'plan_notify'     => (bool) $p->getAttribute('plan_notify'),
            'plan_notify_admin'  => (bool) $p->getAttribute('plan_notify_admin'),
            'plan_email_subject' => $p->getAttribute('plan_email_subject'),
            'plan_email_body'    => $p->getAttribute('plan_email_body'),
            'plan_expiry_reminder_days' => $p->getAttribute('plan_expiry_reminder_days') !== null ? (int) $p->getAttribute('plan_expiry_reminder_days') : null,
            'plan_welcome_discussion'   => (bool) $p->getAttribute('plan_welcome_discussion'),
            'plan_welcome_title' => $p->getAttribute('plan_welcome_title'),
            'plan_welcome_body'  => $p->getAttribute('plan_welcome_body'),
            'plan_welcome_tag_id'=> $p->getAttribute('plan_welcome_tag_id') !== null ? (int) $p->getAttribute('plan_welcome_tag_id') : null,
            'plan_welcome_dm'    => $p->getAttribute('plan_welcome_dm'),
            'plan_grants_product_ids' => self::intIds($p->getAttribute('plan_grants_product_ids')),
            'plan_grants_bundle_id'   => $p->getAttribute('plan_grants_bundle_id') !== null ? (int) $p->getAttribute('plan_grants_bundle_id') : null,
            'is_plan'         => true,
        ], $plans->all());

        return new JsonResponse(['data' => $rows]);
    }

    /**
     * Normaliza a coluna `plan_group_ids` (cast 'array') para uma lista de
     * inteiros positivos; null/não-array vira lista vazia.
     *
     * @return list<int>
     */
    private static function intIds(mixed $raw): array
    {
        if (! is_array($raw)) {
            return [];
        }
        return array_values(array_filter(array_map('intval', $raw), fn (int $id) => $id > 0));
    }
}
