<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Tag;

/**
 * Facetas de tag para a loja: cada tag com a contagem de produtos ativos e
 * públicos que a usam. Só tags com pelo menos um produto visível entram. Público
 * (a loja é pública). Contagem em PHP evita o HAVING-sem-GROUP-BY.
 */
class ListTagsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $items = Tag::query()
            ->withCount(['products as count' => fn ($q) => $q->where('active', true)->where('visibility', 'public')])
            ->orderBy('name')
            ->get()
            ->filter(fn ($t) => (int) $t->count > 0)
            ->sortByDesc('count')
            ->map(fn ($t) => ['name' => (string) $t->name, 'slug' => (string) $t->slug, 'count' => (int) $t->count])
            ->values()
            ->all();

        return new JsonResponse(['data' => $items]);
    }
}
