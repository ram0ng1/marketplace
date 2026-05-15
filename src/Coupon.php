<?php

namespace Ramon\Marketplace;

use Carbon\Carbon;
use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $code
 * @property string $discount_type  'percent' | 'fixed'
 * @property float  $discount_value
 * @property int    $max_redemptions 0 = ilimitado
 * @property int    $times_redeemed
 * @property bool   $new_users_only
 * @property ?string $stripe_coupon_id
 * @property ?Carbon $starts_at
 * @property ?Carbon $expires_at
 * @property bool   $active
 */
class Coupon extends AbstractModel
{
    protected $table = 'marketplace_coupons';

    public $timestamps = true;

    protected $fillable = [
        'code', 'discount_type', 'discount_value',
        'max_redemptions', 'times_redeemed',
        'new_users_only', 'stripe_coupon_id',
        'starts_at', 'expires_at', 'active',
    ];

    protected $casts = [
        'discount_value'  => 'decimal:2',
        'max_redemptions' => 'int',
        'times_redeemed'  => 'int',
        'new_users_only'  => 'bool',
        'active'          => 'bool',
        'created_at'      => 'datetime',
        'updated_at'      => 'datetime',
        'starts_at'       => 'datetime',
        'expires_at'      => 'datetime',
    ];

    /**
     * Normaliza o `code` para uppercase ANTES de salvar (F-018). Combinado
     * com a migration que faz UPDATE ...UPPER(code) nos cupons existentes
     * e o índice unique no `code`, isso permite buscar com
     * `where('code', strtoupper($input))` em vez de
     * `whereRaw('UPPER(code) = ?', [...])`, que não usa índice.
     */
    protected static function boot(): void
    {
        parent::boot();
        static::saving(function (self $coupon) {
            if (is_string($coupon->code)) {
                $coupon->code = strtoupper(trim($coupon->code));
            }
        });
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class, 'coupon_id');
    }

    /**
     * Calcula o desconto aplicável ao subtotal (sem frete). Retorna valor
     * em unidades da moeda da loja (ex.: BRL 12.00 → 12.00). Nunca excede
     * o subtotal — um cupom de R$50 num carrinho de R$30 dá R$30.
     */
    public function calculateDiscount(float $subtotal): float
    {
        if ($this->discount_type === 'percent') {
            $raw = $subtotal * ((float) $this->discount_value / 100);
        } else {
            $raw = (float) $this->discount_value;
        }
        return (float) round(max(0, min($raw, $subtotal)), 2);
    }

    /**
     * Verifica elegibilidade temporal + status + limite global de usos.
     * Regras por-usuário (new_users_only) são validadas no controller.
     */
    public function isValidNow(): bool
    {
        if (! $this->active) return false;
        $now = Carbon::now();
        if ($this->starts_at  && $now->lt($this->starts_at))  return false;
        if ($this->expires_at && $now->gt($this->expires_at)) return false;
        if ($this->max_redemptions > 0 && $this->times_redeemed >= $this->max_redemptions) return false;
        return true;
    }
}
