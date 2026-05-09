<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Category;

class ListCategoriesController implements RequestHandlerInterface
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        // Pool é subtipo de digital — categorias com type=digital cobrem
        // ambos. Só ocultamos digital quando AMBOS digital regular E pool
        // estão off (caso contrário ainda há produtos pra mostrar).
        $hideDigital = ! $digitalEnabled && ! $poolEnabled;

        $rows = Category::withCount('products')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->reject(function (Category $c) use ($physicalEnabled, $hideDigital) {
                if ($c->type === 'physical' && ! $physicalEnabled) return true;
                if ($c->type === 'digital'  && $hideDigital)       return true;
                return false;
            })
            ->map(fn(Category $c) => [
                'id'             => $c->id,
                'name'           => $c->name,
                'slug'           => $c->slug,
                'parent_id'      => $c->parent_id,
                'type'           => $c->type,
                'sort_order'     => $c->sort_order,
                'products_count' => $c->products_count,
            ])->values();

        return new JsonResponse(['data' => $rows]);
    }
}
