<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property int $product_id
 * @property int $rating
 * @property ?string $comment
 * @property bool $approved
 */
class Review extends AbstractModel
{
    protected $table = 'marketplace_reviews';

    protected $fillable = ['user_id', 'product_id', 'rating', 'comment', 'approved'];

    protected $casts = [
        // Ownership check em DeleteReviewController depende disto pra
        // não cair no IDOR de comparação loose com PDO emulated_prepares.
        'user_id'    => 'integer',
        'product_id' => 'integer',
        'rating'     => 'int',
        'approved'   => 'bool',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }
}
