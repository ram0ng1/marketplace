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
 * @property int $quantity
 */
class CartItem extends AbstractModel
{
    protected $table = 'marketplace_cart_items';

    protected $fillable = ['user_id', 'session_key', 'product_id', 'bundle_id', 'quantity', 'selected_cycle'];

    protected $casts = ['quantity' => 'int'];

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
