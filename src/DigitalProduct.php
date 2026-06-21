<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $product_id
 * @property string $file_path
 * @property ?string $original_filename
 * @property int $file_size
 * @property ?string $mime_type
 * @property int $download_limit
 * @property ?string $version
 * @property ?string $changelog
 */
class DigitalProduct extends AbstractModel
{
    protected $table = 'marketplace_digital_products';

    protected $fillable = [
        'product_id', 'file_path', 'original_filename', 'file_size', 'mime_type',
        'download_limit', 'version', 'changelog', 'version_updated_at',
        'processing_status', 'processing_error',
    ];

    protected $casts = [
        'version_updated_at' => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }
}
