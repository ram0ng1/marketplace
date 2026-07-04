<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * @property int $id
 * @property string $name
 * @property string $slug
 * @property ?string $description
 * @property bool $active
 * @property int $position
 * @property \Carbon\Carbon|null $created_at
 * @property \Carbon\Carbon|null $updated_at
 * @property-read \Illuminate\Database\Eloquent\Collection<int, Product> $products
 */
class Collection extends AbstractModel
{
    protected $table = 'marketplace_collections';

    public $timestamps = true;

    protected $fillable = ['name', 'slug', 'description', 'active', 'position'];

    /** @var array<string, string> */
    protected $casts = ['active' => 'bool', 'position' => 'int'];

    /**
     * @return BelongsToMany<Product, $this>
     */
    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'marketplace_collection_product', 'collection_id', 'product_id')
            ->withPivot('position');
    }
}
