<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Book;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;

/**
 * Cria um produto DIGITAL já vinculado a um livro (book_id), pronto para
 * aparecer no estande. Mantém type=digital para reusar o download seguro; o
 * arquivo (PDF/epub) é enviado depois pela tela de produto. Opcionalmente
 * atribui o produto a um vendedor (seller_id) para o split da F1.
 */
class CreateBookProductController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $bookId = (int) ($request->getQueryParams()['id'] ?? 0);
        $book = Book::query()->find($bookId);
        if ($book === null) {
            throw new RouteNotFoundException();
        }

        $categoryId = (int) (Category::query()->min('id') ?? 0);
        if ($categoryId <= 0) {
            return new JsonResponse(['error' => 'category_required'], 422);
        }

        $body = (array) $request->getParsedBody();
        $price = max(0.0, (float) ($body['price'] ?? 0));

        $sellerId = null;
        if (! empty($body['seller_id'])) {
            $sellerId = Seller::query()->whereKey((int) $body['seller_id'])->value('id');
        }

        $slug = Str::slug($book->title) ?: 'livro';
        if (Product::query()->where('slug', $slug)->exists()) {
            $slug .= '-'.substr(bin2hex(random_bytes(2)), 0, 4);
        }

        $product = Product::query()->create([
            'category_id'   => $categoryId,
            'seller_id'     => $sellerId,
            'name'          => $book->title,
            'slug'          => $slug,
            'price'         => $price,
            'type'          => 'digital',
            'description'   => $book->overview,
            'image'         => $book->cover_image,
            'active'        => true,
            'visibility'    => 'public',
            'billing_cycle' => 'one_time',
            'book_id'       => $book->id,
        ]);

        return new JsonResponse(['data' => [
            'product_id' => (int) $product->id,
            'name'       => $product->name,
        ]], 201);
    }
}
