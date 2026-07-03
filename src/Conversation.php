<?php

namespace Ramon\Marketplace;

use Carbon\Carbon;
use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $buyer_id
 * @property int $seller_id
 * @property ?Carbon $last_message_at
 * @property int $buyer_unread
 * @property int $seller_unread
 * @property ?Carbon $created_at
 * @property ?Carbon $updated_at
 * @property-read ?User $buyer
 * @property-read ?Seller $seller
 * @property-read \Illuminate\Database\Eloquent\Collection<int, ConversationMessage> $messages
 */
class Conversation extends AbstractModel
{
    protected $table = 'marketplace_conversations';

    public $timestamps = true;

    protected $fillable = [
        'buyer_id', 'seller_id', 'last_message_at', 'buyer_unread', 'seller_unread',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'buyer_id'        => 'int',
        'seller_id'       => 'int',
        'buyer_unread'    => 'int',
        'seller_unread'   => 'int',
        'last_message_at' => 'datetime',
        'created_at'      => 'datetime',
        'updated_at'      => 'datetime',
    ];

    /**
     * @return HasMany<ConversationMessage, $this>
     */
    public function messages(): HasMany
    {
        return $this->hasMany(ConversationMessage::class, 'conversation_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    /**
     * @return BelongsTo<Seller, $this>
     */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class, 'seller_id');
    }
}
