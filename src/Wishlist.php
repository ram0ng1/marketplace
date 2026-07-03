<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property int $product_id
 * @property string|null $alert_price
 * @property \Carbon\Carbon|null $alerted_at
 * @property \Carbon\Carbon|null $created_at
 * @property \Carbon\Carbon|null $updated_at
 */
class Wishlist extends AbstractModel
{
    protected $table = 'marketplace_wishlists';

    public $timestamps = true;

    protected $fillable = ['user_id', 'product_id', 'alert_price', 'alerted_at'];

    /** @var array<string, string> */
    protected $casts = [
        'alert_price' => 'decimal:2',
        'alerted_at'  => 'datetime',
    ];

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
