<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property ?int $user_id
 * @property ?string $session_key
 * @property int $product_id
 * @property ?int $bundle_id
 * @property int $quantity
 * @property ?string $selected_cycle
 * @property ?string $license_type
 * @property \Carbon\Carbon|null $reminded_at
 */
class CartItem extends AbstractModel
{
    protected $table = 'marketplace_cart_items';

    /**
     * Rastreia created_at/updated_at: o updated_at reflete a última atividade do
     * carrinho e é o sinal do lembrete de carrinho abandonado. O AbstractModel
     * do Flarum tem timestamps=false por default.
     */
    public $timestamps = true;

    protected $fillable = ['user_id', 'session_key', 'product_id', 'bundle_id', 'quantity', 'selected_cycle', 'license_type', 'reminded_at'];

    protected $casts = ['quantity' => 'int', 'reminded_at' => 'datetime'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function bundle(): BelongsTo
    {
        return $this->belongsTo(Bundle::class, 'bundle_id');
    }
}
