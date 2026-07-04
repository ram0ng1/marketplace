<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property string $name
 * @property string $slug
 * @property \Carbon\Carbon|null $created_at
 * @property \Carbon\Carbon|null $updated_at
 * @property-read int|null $count
 */
class Tag extends AbstractModel
{
    protected $table = 'marketplace_tags';

    public $timestamps = true;

    protected $fillable = ['name', 'slug'];

    /**
     * @return BelongsToMany<Product, $this>
     */
    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'marketplace_product_tag', 'tag_id', 'product_id');
    }

    /**
     * Normaliza um rótulo livre em slug estável e resolve/cria a Tag. Rótulos
     * vazios ou longos demais são ignorados/truncados.
     */
    public static function resolve(string $label): ?self
    {
        $name = mb_substr(trim($label), 0, 60);
        if ($name === '') {
            return null;
        }
        $slug = Str::slug($name);
        if ($slug === '') {
            return null;
        }

        return static::query()->firstOrCreate(['slug' => $slug], ['name' => $name]);
    }
}
