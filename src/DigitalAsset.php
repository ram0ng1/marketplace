<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Arquivo único do "pool" de um produto unique_per_buyer. Cada asset é
 * entregue exatamente uma vez (claim em order_item). Não reaproveita.
 *
 * @property int $id
 * @property int $product_id
 * @property string $filename
 * @property string $path
 * @property int $file_size
 * @property ?string $mime_type
 * @property ?int $claimed_by_order_item_id
 * @property ?\Carbon\Carbon $claimed_at
 */
class DigitalAsset extends AbstractModel
{
    protected $table = 'marketplace_digital_assets';

    protected $fillable = [
        'product_id', 'filename', 'path', 'file_size', 'mime_type',
        'claimed_by_order_item_id', 'claimed_at', 'download_token',
    ];

    protected $casts = [
        // FKs como int — DownloadAssetController consulta orderItem via essa FK.
        'product_id'                 => 'integer',
        'claimed_by_order_item_id'   => 'integer',
        'claimed_at'                 => 'datetime',
        'file_size'                  => 'int',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function orderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class, 'claimed_by_order_item_id');
    }

    public function isClaimed(): bool
    {
        return $this->claimed_by_order_item_id !== null;
    }
}
