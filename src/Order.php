<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * @property int $id
 * @property ?int $user_id
 * @property string $reference
 * @property string $currency
 * @property float $subtotal
 * @property float $shipping_cost
 * @property float $total
 * @property float $discount_total
 * @property ?string $coupon_code
 * @property ?int $coupon_seller_id
 * @property ?string $gift_card_code
 * @property float $gift_applied
 * @property string $payment_method
 * @property string $payment_status
 * @property string $status
 * @property ?string $stripe_session_id
 * @property ?string $stripe_payment_intent
 * @property ?\Carbon\Carbon $paid_at
 */
class Order extends AbstractModel
{
    protected $table = 'marketplace_orders';

    public $timestamps = true;

    protected $fillable = [
        'user_id', 'reference',
        'full_name', 'email', 'phone',
        'address1', 'address2', 'city', 'postcode', 'country', 'notes',
        'currency', 'subtotal', 'shipping_cost', 'total',
        'coupon_code', 'discount_total', 'coupon_seller_id',
        'gift_card_code', 'gift_applied',
        'invite_id',
        'payment_method', 'payment_status',
        'stripe_session_id', 'stripe_payment_intent', 'last_webhook_event_id',
        'status', 'paid_at', 'shipped_at', 'delivered_at', 'cancelled_at',
        'age_confirmed_at', 'age_confirmed_ip',
    ];

    protected $casts = [
        'user_id'          => 'integer',
        'invite_id'        => 'integer',
        'coupon_seller_id' => 'integer',
        'gift_applied'     => 'decimal:2',
        'subtotal'       => 'decimal:2',
        'shipping_cost'  => 'decimal:2',
        'total'          => 'decimal:2',
        'discount_total' => 'decimal:2',
        'created_at'     => 'datetime',
        'updated_at'     => 'datetime',
        'paid_at'        => 'datetime',
        'shipped_at'     => 'datetime',
        'delivered_at'   => 'datetime',
        'cancelled_at'   => 'datetime',
        'age_confirmed_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class, 'order_id');
    }

    public function activation(): HasOne
    {
        return $this->hasOne(OrderActivation::class, 'order_id');
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class, 'order_id');
    }

    public function isPaid(): bool
    {
        return $this->payment_status === 'paid';
    }

    public function invite(): BelongsTo
    {
        return $this->belongsTo(ProductInvite::class, 'invite_id');
    }

    public function isGrant(): bool
    {
        return $this->payment_method === 'grant';
    }

    public static function generateReference(): string
    {
        return 'MP-' . strtoupper(bin2hex(random_bytes(5)));
    }
}
