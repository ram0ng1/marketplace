<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Histórico de versões de um produto digital. Permite que o Composer
 * ofereça várias versões (1.0.0, 2.0.0, 3.0.0) e o cliente baixe a que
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
