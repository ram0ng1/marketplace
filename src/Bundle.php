<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * @property int    $id
 * @property string $name
 * @property string $slug
 * @property ?string $description
 * @property ?string $image
 * @property float  $price
 * @property bool   $active
 * @property int    $sort_order
 */
class Bundle extends AbstractModel
{
    protected $table = 'marketplace_bundles';

    public $timestamps = true;

    protected $fillable = [
        'name', 'slug', 'description', 'image', 'price',
        'active', 'sort_order',
    ];

    protected $casts = [
        'price'      => 'decimal:2',
        'active'     => 'bool',
        'sort_order' => 'int',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function products(): BelongsToMany
    {
        return $this->belongsToMany(
            Product::class,
            'marketplace_bundle_products',
            'bundle_id',
            'product_id'
        )->withPivot('quantity');
    }

    public static function generateSlug(string $name): string
    {
        $base = preg_replace('/[^a-z0-9]+/i', '-', strtolower($name));
        $base = trim($base, '-') ?: 'bundle';
        $slug = $base;
        $i = 2;
        while (self::where('slug', $slug)->exists()) {
            $slug = $base . '-' . $i++;
        }
        return $slug;
    }
}
