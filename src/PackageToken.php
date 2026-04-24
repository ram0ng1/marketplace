<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property string $token
 * @property ?string $name
 * @property ?\Carbon\Carbon $last_used_at
 * @property ?\Carbon\Carbon $revoked_at
 */
class PackageToken extends AbstractModel
{
    protected $table = 'marketplace_tokens';

    protected $fillable = ['user_id', 'token', 'name'];

    protected $casts = [
        'last_used_at' => 'datetime',
        'revoked_at'   => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isActive(): bool
    {
        return $this->revoked_at === null;
    }

    public static function generate(): string
    {
        // "mp_" prefix make it easy to spot tokens accidentally leaked in logs
        return 'mp_' . bin2hex(random_bytes(24));
    }
}
