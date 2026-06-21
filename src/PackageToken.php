<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property string $token_hash  SHA-256 (hex) do plaintext — único registro persistido.
 * @property ?string $name
 * @property ?\Carbon\Carbon $last_used_at
 * @property ?\Carbon\Carbon $revoked_at
 */
class PackageToken extends AbstractModel
{
    protected $table = 'marketplace_tokens';

    protected $fillable = [
        'user_id', 'token_hash', 'preview', 'name',
        'bound_domain', 'bound_ip', 'first_used_at',
    ];

    protected $casts = [
        'user_id'       => 'integer',
        'last_used_at'  => 'datetime',
        'revoked_at'    => 'datetime',
        'first_used_at' => 'datetime',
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
        return 'mp_' . bin2hex(random_bytes(24));
    }

    public static function hashToken(string $plaintext): string
    {
        return hash('sha256', $plaintext);
    }
}
