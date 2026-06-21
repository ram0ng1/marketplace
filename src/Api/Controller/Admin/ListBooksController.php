<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Book;
use Ramon\Marketplace\Product;

/**
 * Lista os livros do catálogo para o admin, com a contagem de produtos
 * vinculados (espelha ListCoursesController).
 */
class ListBooksController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $search = trim((string) ($request->getQueryParams()['search'] ?? ''));

        $query = Book::query()->orderByDesc('id');
        if ($search !== '') {
            $query->where('title', 'like', '%'.$search.'%');
        }

        /** @var \Illuminate\Database\Eloquent\Collection<int, Book> $books */
        $books = $query->get();

        $productCounts = Product::query()
            ->whereIn('book_id', $books->pluck('id')->all())
            ->selectRaw('book_id, count(*) as total')
            ->groupBy('book_id')
            ->pluck('total', 'book_id');

        $data = $books->map(fn (Book $b) => [
            'id'            => (int) $b->id,
            'title'         => $b->title,
            'slug'          => $b->slug,
            'authors'       => $b->authors,
            'format'        => $b->format,
            'active'        => (bool) $b->active,
            'product_count' => (int) ($productCounts[$b->id] ?? 0),
        ])->all();

        return new JsonResponse(['data' => $data]);
    }
}
