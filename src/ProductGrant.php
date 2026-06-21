<?php

namespace Ramon\Marketplace;

use Carbon\Carbon;
use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $product_id
 * @property int $user_id
 * @property ?int $invite_id
 * @property ?int $granted_by_user_id
 * @property ?string $note
 * @property ?Carbon $expires_at
 * @property ?Carbon $revoked_at
 * @property ?int $revoked_by_user_id
 */
class ProductGrant extends AbstractModel
{
    protected $table = 'marketplace_product_grants';

    public $timestamps = true;

    protected $fillable = [
        'product_id', 'user_id', 'invite_id',
        'granted_by_user_id', 'note',
        'expires_at', 'revoked_at', 'revoked_by_user_id',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
        'revoked_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function invite(): BelongsTo
    {
        return $this->belongsTo(ProductInvite::class, 'invite_id');
    }

    public function isActive(): bool
    {
        if ($this->revoked_at !== null) return false;
        if ($this->expires_at !== null && $this->expires_at->isPast()) return false;
        return true;
    }
}
