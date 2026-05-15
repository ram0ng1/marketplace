<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $order_id
 * @property int $product_id
 * @property string $product_name
 * @property string $product_type
 * @property int $quantity
 * @property float $price
 * @property int $download_count
 * @property int $download_limit
 */
class OrderItem extends AbstractModel
{
    protected $table = 'marketplace_order_items';

    // Flarum's AbstractModel desabilita timestamps por padrão; precisamos
    // habilitar aqui para que created_at/updated_at sejam preenchidos.
    public $timestamps = true;

    protected $fillable = [
        'order_id', 'product_id', 'product_name', 'product_type',
        'bundle_id', 'bundle_name',
        'quantity', 'price', 'selected_cycle', 'download_count', 'download_limit',
        'license_key', 'license_revoked_at', 'license_domain', 'revoked_by_admin',
        'expires_at',
    ];

    protected $casts = [
        // order_id/product_id como int — o `!==` de ownership em download/
        // refund controllers vai por order->user_id, mas as FKs também
        // devem ser estritamente tipadas pra evitar PDO emulated-prepares
        // devolver string.
        'order_id'           => 'integer',
        'product_id'         => 'integer',
        'bundle_id'          => 'integer',
        'price'              => 'decimal:2',
        'quantity'           => 'int',
        'download_count'     => 'int',
        'download_limit'     => 'int',
        'created_at'         => 'datetime',
        'updated_at'         => 'datetime',
        'last_checked_at'    => 'datetime',
        'license_revoked_at' => 'datetime',
        'expires_at'         => 'datetime',
        'revoked_by_admin'   => 'bool',
    ];

    public static function generateLicenseKey(): string
    {
        return 'mp_lic_' . bin2hex(random_bytes(20));
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function downloads(): HasMany
    {
        return $this->hasMany(DownloadLog::class, 'order_item_id');
    }

    public function canDownload(): bool
    {
        return $this->product_type === 'digital'
            && ($this->download_limit === 0 || $this->download_count < $this->download_limit);
    }
}
