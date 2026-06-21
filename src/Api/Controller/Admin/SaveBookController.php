<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Book;

/**
 * Cria (POST) ou atualiza (PATCH /{id}) os metadados de um livro. A venda é
 * configurada depois ligando um produto digital ao livro (Product.book_id).
 * Lê só os campos permitidos (§7). Espelha SaveCourseController.
 */
class SaveBookController extends AbstractAdminController
{
    private const ALLOWED_FORMATS = ['ebook', 'pdf', 'epub', 'audiobook'];

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $bookId = (int) ($request->getQueryParams()['id'] ?? 0);
        $body = (array) $request->getParsedBody();

        if ($bookId > 0) {
            $book = Book::query()->find($bookId);
            if ($book === null) {
                throw new RouteNotFoundException();
            }
        } else {
            $book = new Book();
        }

        if (array_key_exists('title', $body)) {
            $title = trim((string) $body['title']);
            if ($title === '') {
                return new JsonResponse(['error' => 'title_required'], 422);
            }
            $book->title = mb_substr($title, 0, 200);
        } elseif (! $book->exists) {
            return new JsonResponse(['error' => 'title_required'], 422);
        }

        if (array_key_exists('slug', $body) || ! $book->exists) {
            $raw = trim((string) ($body['slug'] ?? $book->title));
            $slug = Str::slug($raw) ?: 'livro';
            if (Book::query()->where('slug', $slug)->where('id', '!=', $book->id ?? 0)->exists()) {
                $slug .= '-'.substr(bin2hex(random_bytes(2)), 0, 4);
            }
            $book->slug = $slug;
        }

        $strings = ['authors', 'isbn', 'language', 'publisher', 'edition', 'cover_image', 'sample_url', 'overview'];
        foreach ($strings as $field) {
            if (array_key_exists($field, $body)) {
                $val = trim((string) $body[$field]);
                $book->{$field} = $val !== '' ? $val : null;
            }
        }

        if (array_key_exists('format', $body)) {
            $format = (string) $body['format'];
            $book->format = in_array($format, self::ALLOWED_FORMATS, true) ? $format : 'ebook';
        }
        if (array_key_exists('year', $body)) {
            $year = (int) $body['year'];
            $book->year = $year > 0 ? $year : null;
        }
        if (array_key_exists('page_count', $body)) {
            $pages = (int) $body['page_count'];
            $book->page_count = $pages > 0 ? $pages : null;
        }
        if (array_key_exists('active', $body)) {
            $book->active = filter_var($body['active'], FILTER_VALIDATE_BOOLEAN);
        }

        $book->save();

        return new JsonResponse(['data' => ['id' => (int) $book->id]], $bookId > 0 ? 200 : 201);
    }
}
