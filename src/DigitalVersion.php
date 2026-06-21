<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Histórico de versões de um produto digital. Permite que o Composer
 * bate com o constraint dele (`composer update` respeita semver).
 *
 * @property int $id
 * @property int $product_id
 * @property string $version
 * @property string $file_path
 * @property ?string $original_filename
 * @property int $file_size
 * @property ?string $mime_type
 * @property ?string $changelog
 * @property ?\Carbon\Carbon $released_at
 */
class DigitalVersion extends AbstractModel
{
    protected $table = 'marketplace_digital_versions';

    protected $fillable = [
        'product_id', 'version', 'file_path', 'original_filename',
        'file_size', 'mime_type', 'changelog', 'released_at',
        'source', 'github_release_id',
    ];

    protected $casts = [
        'released_at' => 'datetime',
        'file_size'   => 'int',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }
}
