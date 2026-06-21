<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Avaliação de uma loja por um comprador. Distinto de Review (produto): aqui o
 * alvo é o VENDEDOR. `order_id` é a prova de compra; `seller_reply` é a
 * resposta opcional do dono da loja.
 *
 * @property int $id
 * @property int $seller_id
 * @property int $author_id
 * @property ?int $product_id
 * @property ?int $order_id
 * @property int $rating
 * @property ?string $body
 * @property ?string $seller_reply
 * @property bool $approved
 * @property ?\Carbon\Carbon $created_at
 * @property ?\Carbon\Carbon $updated_at
 * @property-read ?\Flarum\User\User $author
 * @property-read ?Seller $seller
 * @property-read ?\Ramon\Marketplace\Product $product
 */
class SellerReview extends AbstractModel
{
    protected $table = 'marketplace_seller_reviews';

    protected $fillable = [
        'seller_id', 'author_id', 'product_id', 'order_id', 'rating', 'body', 'seller_reply', 'approved',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'seller_id' => 'integer',
        'author_id' => 'integer',
        'product_id' => 'integer',
        'order_id'  => 'integer',
        'rating'    => 'int',
        'approved'  => 'bool',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    /** @return BelongsTo<Seller, $this> */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class, 'seller_id');
    }

    /** @return BelongsTo<User, $this> */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }
}
