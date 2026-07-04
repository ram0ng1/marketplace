<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $product_id
 * @property ?int $reporter_id
 * @property string $reason
 * @property ?string $details
 * @property string $status
 * @property ?string $resolution_note
 * @property ?int $handled_by
 * @property \Carbon\Carbon|null $handled_at
 * @property \Carbon\Carbon|null $created_at
 * @property \Carbon\Carbon|null $updated_at
 */
class ProductReport extends AbstractModel
{
    public const STATUS_PENDING = 'pending';
    public const STATUS_REVIEWING = 'reviewing';
    public const STATUS_RESOLVED = 'resolved';
    public const STATUS_DISMISSED = 'dismissed';

    /** @var list<string> */
    public const REASONS = ['ip_dmca', 'prohibited', 'misleading', 'malware', 'other'];

    /** @var list<string> */
    public const STATUSES = [self::STATUS_PENDING, self::STATUS_REVIEWING, self::STATUS_RESOLVED, self::STATUS_DISMISSED];

    protected $table = 'marketplace_product_reports';

    public $timestamps = true;

    protected $fillable = ['product_id', 'reporter_id', 'reason', 'details', 'status', 'resolution_note', 'handled_by', 'handled_at'];

    /** @var array<string, string> */
    protected $casts = ['handled_at' => 'datetime'];

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }
}
