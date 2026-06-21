<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Book;
use Ramon\Marketplace\Product;

/**
 * Remove um livro do catálogo. Desliga o vínculo nos produtos (book_id = null)
 * em vez de apagá-los — o produto digital segue vendável sem os metadados.
 */
class DeleteBookController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $book = Book::query()->find($id);
        if ($book !== null) {
            Product::query()->where('book_id', $book->id)->update(['book_id' => null]);
            $book->delete();
        }

        return new EmptyResponse(204);
    }
}
