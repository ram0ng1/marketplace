<?php

namespace Ramon\Marketplace\Service\Book;

use Illuminate\Support\Str;
use Ramon\Marketplace\Book;

/**
 * Sincroniza o registro de livro vinculado a um produto digital. Carrega o livro
 * pelo id existente ou cria um novo, aplica os metadados informados no form do
 * produto (autores, formato, idioma) e devolve o id para gravar em
 * Product.book_id. Centraliza o slug + allowlist de formato espelhando o
 * SaveBookController, evitando duplicar essa lógica nos controllers de produto.
 */
class BookLinker
{
    private const ALLOWED_FORMATS = ['ebook', 'pdf', 'epub', 'audiobook'];

    /**
     * @param array<string, mixed> $meta
     */
    public function sync(?int $existingBookId, string $title, array $meta): int
    {
        $book = $existingBookId !== null && $existingBookId > 0
            ? Book::query()->find($existingBookId)
            : null;
        if ($book === null) {
            $book = new Book();
        }

        $title = trim($title);
        $book->title = $title !== '' ? mb_substr($title, 0, 200) : 'Livro';

        if (! $book->exists || $book->slug === null || $book->slug === '') {
            $slug = Str::slug($book->title) ?: 'livro';
            if (Book::query()->where('slug', $slug)->where('id', '!=', $book->id ?? 0)->exists()) {
                $slug .= '-'.substr(bin2hex(random_bytes(2)), 0, 4);
            }
            $book->slug = $slug;
        }

        if (array_key_exists('authors', $meta)) {
            $authors = trim((string) $meta['authors']);
            $book->authors = $authors !== '' ? $authors : null;
        }

        if (array_key_exists('format', $meta)) {
            $format = (string) $meta['format'];
            $book->format = in_array($format, self::ALLOWED_FORMATS, true) ? $format : 'ebook';
        } elseif (! $book->exists) {
            $book->format = 'ebook';
        }

        if (array_key_exists('language', $meta)) {
            $language = trim((string) $meta['language']);
            $book->language = $language !== '' ? $language : null;
        }

        $book->active = true;
        $book->save();

        return (int) $book->id;
    }
}
