<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Registro que o cupom X foi usado no pedido Y pelo usuário Z.
 * Serve para auditoria e para impor regra `new_users_only` (checamos
 * se o user_id já possui redemption anterior).
 */
class CouponRedemption extends AbstractModel
{
    protected $table = 'marketplace_coupon_redemptions';

    public $timestamps = true;
    const UPDATED_AT = null;  // tabela só tem created_at

    protected $fillable = [
        'coupon_id', 'order_id', 'user_id', 'discount_amount',
    ];

    protected $casts = [
        'discount_amount' => 'decimal:2',
        'created_at'      => 'datetime',
    ];

    public function coupon(): BelongsTo { return $this->belongsTo(Coupon::class, 'coupon_id'); }
    public function order(): BelongsTo  { return $this->belongsTo(Order::class, 'order_id'); }
}
