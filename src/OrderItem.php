<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $order_id
 * @property int $product_id
 * @property ?int $seller_id
 * @property string $product_name
 * @property string $product_type
 * @property int $quantity
 * @property float $price
 * @property ?string $license_type
 * @property ?string $application_fee_amount
 * @property ?string $seller_amount
 * @property ?string $stripe_transfer_id
 * @property int $download_count
 * @property int $download_limit
 * @property ?string $license_key
 * @property ?string $license_domain
 * @property bool $revoked_by_admin
 * @property ?\Carbon\Carbon $license_revoked_at
 * @property ?\Carbon\Carbon $last_checked_at
 * @property ?\Carbon\Carbon $expires_at
 */
class OrderItem extends AbstractModel
{
    protected $table = 'marketplace_order_items';

    public $timestamps = true;

    protected $fillable = [
        'order_id', 'product_id', 'seller_id', 'product_name', 'product_type',
        'bundle_id', 'bundle_name',
        'quantity', 'price', 'selected_cycle', 'license_type', 'download_count', 'download_limit',
        'license_key', 'license_revoked_at', 'license_domain', 'revoked_by_admin',
        'expires_at',
        'application_fee_amount', 'seller_amount', 'stripe_transfer_id',
    ];

    protected $casts = [
        'order_id'           => 'integer',
        'product_id'         => 'integer',
        'seller_id'          => 'integer',
        'bundle_id'          => 'integer',
        'price'              => 'decimal:2',
        'application_fee_amount' => 'decimal:2',
        'seller_amount'      => 'decimal:2',
        'quantity'           => 'int',
        'download_count'     => 'int',
        'download_limit'     => 'int',
        'created_at'         => 'datetime',
        'updated_at'         => 'datetime',
        'last_checked_at'    => 'datetime',
        'license_revoked_at' => 'datetime',
        'revoke_notified_at' => 'datetime',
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

    /**
     * Vendedor que recebe o repasse deste item. NULL = item do admin/legado.
     *
     * @return BelongsTo<Seller, $this>
     */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class, 'seller_id');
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
