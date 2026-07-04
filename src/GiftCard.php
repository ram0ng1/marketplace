<?php

namespace Ramon\Marketplace;

use Carbon\Carbon;
use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property string $code
 * @property string $currency
 * @property float $initial_amount
 * @property float $balance
 * @property string $status  'pending' | 'active' | 'depleted' | 'void'
 * @property ?int $purchaser_id
 * @property ?string $recipient_email
 * @property ?string $recipient_name
 * @property ?string $message
 * @property ?string $stripe_session_id
 * @property ?Carbon $delivered_at
 * @property ?Carbon $activated_at
 * @property ?Carbon $expires_at
 * @property ?Carbon $created_at
 * @property ?Carbon $updated_at
 * @property-read ?User $purchaser
 */
class GiftCard extends AbstractModel
{
    protected $table = 'marketplace_gift_cards';

    public $timestamps = true;

    public const STATUS_PENDING  = 'pending';
    public const STATUS_ACTIVE   = 'active';
    public const STATUS_DEPLETED = 'depleted';
    public const STATUS_VOID     = 'void';

    protected $fillable = [
        'code', 'currency', 'initial_amount', 'balance', 'status',
        'purchaser_id', 'recipient_email', 'recipient_name', 'message',
        'stripe_session_id', 'delivered_at', 'activated_at', 'expires_at',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'initial_amount' => 'decimal:2',
        'balance'        => 'decimal:2',
        'purchaser_id'   => 'int',
        'delivered_at'   => 'datetime',
        'activated_at'   => 'datetime',
        'expires_at'     => 'datetime',
        'created_at'     => 'datetime',
        'updated_at'     => 'datetime',
    ];

    public static function boot(): void
    {
        parent::boot();
        static::saving(function (self $card) {
            if (is_string($card->code)) {
                $card->code = strtoupper(trim($card->code));
            }
        });
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function purchaser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'purchaser_id');
    }

    /**
     * Pode ser resgatado agora: ativo, com saldo e dentro da validade.
     */
    public function isRedeemable(): bool
    {
        if ($this->status !== self::STATUS_ACTIVE) {
            return false;
        }
        if ((float) $this->balance <= 0) {
            return false;
        }
        if ($this->expires_at && Carbon::now()->gt($this->expires_at)) {
            return false;
        }
        return true;
    }

    /**
     * Gera um codigo legivel e unico no formato GIFT-XXXX-XXXX-XXXX.
     */
    public static function generateCode(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        do {
            $blocks = [];
            for ($b = 0; $b < 3; $b++) {
                $chunk = '';
                for ($i = 0; $i < 4; $i++) {
                    $chunk .= $alphabet[random_int(0, strlen($alphabet) - 1)];
                }
                $blocks[] = $chunk;
            }
            $code = 'GIFT-' . implode('-', $blocks);
        } while (self::query()->where('code', $code)->exists());

        return $code;
    }
}
