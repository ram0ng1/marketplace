<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Collection;

/**
 * Coleções ativas da loja, com a contagem de produtos ativos/públicos de cada.
 * Só coleções com pelo menos um produto visível entram. Público.
 */
class ListCollectionsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $items = Collection::query()
            ->where('active', true)
            ->withCount(['products as count' => fn ($q) => $q->where('active', true)->where('visibility', 'public')])
            ->orderBy('position')
            ->orderByDesc('id')
            ->get()
            ->filter(fn ($c) => (int) $c->count > 0)
            ->map(fn ($c) => [
                'name'        => (string) $c->name,
                'slug'        => (string) $c->slug,
                'description' => $c->description,
                'count'       => (int) $c->count,
            ])
            ->values()
            ->all();

        return new JsonResponse(['data' => $items]);
    }
}
