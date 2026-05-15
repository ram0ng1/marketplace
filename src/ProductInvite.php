<?php

namespace Ramon\Marketplace;

use Carbon\Carbon;
use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $product_id
 * @property string $token
 * @property ?int $created_by_user_id
 * @property int $max_uses
 * @property int $used_count
 * @property ?string $note
 * @property ?Carbon $expires_at
 * @property ?Carbon $revoked_at
 */
class ProductInvite extends AbstractModel
{
    protected $table = 'marketplace_product_invites';

    public $timestamps = true;

    protected $fillable = [
        // 'token' não persiste mais — só `token_hash` + `preview`. Mantemos
        // a entrada no fillable pra retrocompat caso alguma migration de
        // backfill antiga ainda tente popular durante o roll-forward.
        'product_id', 'token', 'token_hash', 'preview', 'created_by_user_id',
        'max_uses', 'used_count', 'comp', 'trial_days', 'note',
        'expires_at', 'revoked_at',
    ];

    protected $casts = [
        'max_uses'   => 'int',
        'used_count' => 'int',
        'comp'       => 'bool',
        'trial_days' => 'int',
        'expires_at' => 'datetime',
        'revoked_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public const STATUS_AVAILABLE = 'available';
    public const STATUS_EXPIRED   = 'expired';
    public const STATUS_EXHAUSTED = 'exhausted';
    public const STATUS_REVOKED   = 'revoked';

    /**
     * Token URL-safe de 32 bytes random (base64url, ~43 chars).
     * Plaintext NÃO persiste — só `token_hash` (sha256) + `preview` pra UI.
     * Cliente recebe o plaintext na criação; admin pode reexibir a URL só
     * dentro do TTL do response (não há recovery do hash).
     */
    public static function generateToken(): string
    {
        return rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    }

    /** Hash determinístico de lookup. Igual em todas as camadas. */
    public static function hashToken(string $plaintext): string
    {
        return hash('sha256', $plaintext);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function isRevoked(): bool
    {
        return $this->revoked_at !== null;
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    public function isExhausted(): bool
    {
        return $this->max_uses > 0 && $this->used_count >= $this->max_uses;
    }

    /** Status legível pra UI (não consome o invite, só inspeciona). */
    public function status(): string
    {
        if ($this->isRevoked())   return self::STATUS_REVOKED;
        if ($this->isExpired())   return self::STATUS_EXPIRED;
        if ($this->isExhausted()) return self::STATUS_EXHAUSTED;
        return self::STATUS_AVAILABLE;
    }

    public function isAvailable(): bool
    {
        return $this->status() === self::STATUS_AVAILABLE;
    }

    /** Convite em modo "presentear" — claim cria Order $0 mesmo pra produto pago. */
    public function isComp(): bool
    {
        return (bool) $this->comp;
    }

    /** Convite com período de teste — claim cria Order $0 com OrderItem.expires_at futuro. */
    public function hasTrial(): bool
    {
        return (int) $this->trial_days > 0;
    }
}
