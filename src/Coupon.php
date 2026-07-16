<?php

namespace Ramon\Marketplace;

use Carbon\Carbon;
use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property ?int   $seller_id  NULL = cupom da plataforma; preenchido = cupom do vendedor
 * @property string $code
 * @property string $discount_type  'percent' | 'fixed'
 * @property float  $discount_value
 * @property string $product_scope  'all' | 'include' | 'exclude'
 * @property ?list<int> $product_ids  produtos selecionados (include/exclude)
 * @property int    $max_redemptions 0 = ilimitado
 * @property int    $times_redeemed
 * @property bool   $new_users_only
 * @property ?string $stripe_coupon_id
 * @property ?Carbon $starts_at
 * @property ?Carbon $expires_at
 * @property bool   $active
 * @property ?Carbon $created_at
 * @property ?Carbon $updated_at
 * @property-read ?Seller $seller
 */
class Coupon extends AbstractModel
{
    protected $table = 'marketplace_coupons';

    public $timestamps = true;

    protected $fillable = [
        'seller_id',
        'code', 'discount_type', 'discount_value',
        'product_scope', 'product_ids',
        'max_redemptions', 'times_redeemed',
        'new_users_only', 'stripe_coupon_id',
        'starts_at', 'expires_at', 'active',
    ];

    protected $casts = [
        'seller_id'       => 'int',
        'discount_value'  => 'decimal:2',
        'product_ids'     => 'array',
        'max_redemptions' => 'int',
        'times_redeemed'  => 'int',
        'new_users_only'  => 'bool',
        'active'          => 'bool',
        'created_at'      => 'datetime',
        'updated_at'      => 'datetime',
        'starts_at'       => 'datetime',
        'expires_at'      => 'datetime',
    ];

    public static function boot(): void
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
     * @return BelongsTo<Seller, $this>
     */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class, 'seller_id');
    }

    /**
     * Cupom do vendedor: incide só nos itens daquele vendedor no carrinho, e é
     * o próprio vendedor que absorve o desconto no split (não a plataforma).
     */
    public function isSellerScoped(): bool
    {
        return $this->seller_id !== null;
    }

    /** Cupom restrito a certos produtos (include) ou a todos menos alguns (exclude). */
    public function isProductScoped(): bool
    {
        return ($this->product_scope ?: 'all') !== 'all';
    }

    /**
     * O cupom incide neste produto? include = só os selecionados; exclude =
     * todos menos os selecionados; all = qualquer produto.
     */
    public function appliesToProduct(int $productId): bool
    {
        $scope = $this->product_scope ?: 'all';
        if ($scope === 'all') {
            return true;
        }
        $ids = is_array($this->product_ids) ? array_map('intval', $this->product_ids) : [];
        $in  = in_array($productId, $ids, true);
        return $scope === 'include' ? $in : ! $in;
    }

    /**
     * Tem QUALQUER escopo (vendedor ou produto)? Quando true, o desconto incide
     * só no subtotal elegível e vai ao Stripe como amount_off fixo — nunca um
     * percentual na sessão inteira (que descontaria itens fora do escopo).
     */
    public function isScoped(): bool
    {
        return $this->isSellerScoped() || $this->isProductScoped();
    }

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
     * Normaliza a entrada de escopo de produto vinda do form. Escopo inválido
     * cai em 'all'; ids são inteiros positivos únicos. 'all' zera a lista.
     *
     * @param  mixed $scope
     * @param  mixed $ids
     * @return array{product_scope: string, product_ids: ?list<int>}
     */
    public static function normalizeProductScope($scope, $ids): array
    {
        $scope = in_array($scope, ['include', 'exclude'], true) ? $scope : 'all';
        if ($scope === 'all') {
            return ['product_scope' => 'all', 'product_ids' => null];
        }
        $list = is_array($ids)
            ? array_values(array_unique(array_filter(array_map('intval', $ids), fn ($v) => $v > 0)))
            : [];

        return ['product_scope' => $scope, 'product_ids' => $list === [] ? null : $list];
    }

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
