<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property int $order_id
 * @property ?int $order_item_id
 * @property string $reason
 * @property string $status
 * @property ?string $admin_response
 * @property ?float $refund_amount
 * @property ?string $stripe_refund_id
 * @property bool $revoked_license
 * @property ?int $decided_by
 * @property ?\Carbon\Carbon $decided_at
 */
class RefundRequest extends AbstractModel
{
    protected $table = 'marketplace_refund_requests';

    public $timestamps = true;

    protected $fillable = [
        'user_id', 'order_id', 'order_item_id',
        'reason', 'status', 'admin_response',
        'refund_amount', 'stripe_refund_id', 'revoked_license',
        'decided_by', 'decided_at',
    ];

    protected $casts = [
        'user_id'         => 'integer',
        'order_id'        => 'integer',
        'order_item_id'   => 'integer',
        'decided_by'      => 'integer',
        'refund_amount'   => 'decimal:2',
        'revoked_license' => 'bool',
        'decided_at'      => 'datetime',
        'created_at'      => 'datetime',
        'updated_at'      => 'datetime',
    ];

    public const STATUS_PENDING   = 'pending';
    public const STATUS_APPROVED  = 'approved';
    public const STATUS_DENIED    = 'denied';
    public const STATUS_CANCELLED = 'cancelled';

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }

    public function orderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class, 'order_item_id');
    }

    public function decidedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }
}
