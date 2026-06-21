<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Livro como entidade de catálogo independente. É vendido por um ou mais
 * produtos digitais que apontam para ele (Product.book_id); a posse do produto
 * libera o download do arquivo pelo pipeline seguro. Espelha o Course.
 *
 * @property int $id
 * @property string $title
 * @property ?string $slug
 * @property ?string $authors
 * @property ?string $isbn
 * @property ?string $language
 * @property string $format
 * @property ?string $publisher
 * @property ?int $year
 * @property ?string $edition
 * @property ?string $cover_image
 * @property ?string $sample_url
 * @property ?int $page_count
 * @property ?string $overview
 * @property bool $active
 */
class Book extends AbstractModel
{
    protected $table = 'marketplace_books';

    protected $fillable = [
        'title', 'slug', 'authors', 'isbn', 'language', 'format', 'publisher',
        'year', 'edition', 'cover_image', 'sample_url', 'page_count', 'overview', 'active',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'year'       => 'int',
        'page_count' => 'int',
        'active'     => 'bool',
    ];

    /** @return HasMany<Product, $this> */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'book_id');
    }
}
