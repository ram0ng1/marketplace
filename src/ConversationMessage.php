<?php

namespace Ramon\Marketplace;

use Carbon\Carbon;
use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $conversation_id
 * @property int $sender_id
 * @property string $body
 * @property ?string $attachment_path
 * @property ?Carbon $created_at
 * @property ?Carbon $updated_at
 * @property-read ?User $sender
 * @property-read ?Conversation $conversation
 */
class ConversationMessage extends AbstractModel
{
    protected $table = 'marketplace_conversation_messages';

    public $timestamps = true;

    protected $fillable = [
        'conversation_id', 'sender_id', 'body', 'attachment_path',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'conversation_id' => 'int',
        'sender_id'       => 'int',
        'created_at'      => 'datetime',
        'updated_at'      => 'datetime',
    ];

    /**
     * @return BelongsTo<Conversation, $this>
     */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class, 'conversation_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
