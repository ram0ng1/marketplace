<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property int $product_id
 * @property ?int $order_id
 * @property ?string $stripe_subscription_id
 * @property ?string $stripe_customer_id
 * @property ?string $stripe_price_id
 * @property string $status
 * @property bool $cancel_at_period_end
 * @property ?\Carbon\Carbon $current_period_start
 * @property ?\Carbon\Carbon $current_period_end
 * @property ?\Carbon\Carbon $started_at
 * @property ?\Carbon\Carbon $ended_at
 * @property ?string $last_error
 */
class Subscription extends AbstractModel
{
    protected $table = 'marketplace_subscriptions';

    protected $fillable = [
        'user_id', 'product_id', 'order_id',
        'stripe_subscription_id', 'stripe_customer_id', 'stripe_price_id',
        'status', 'cancel_at_period_end',
        'current_period_start', 'current_period_end',
        'started_at', 'ended_at', 'last_error',
        'license_key', 'license_revoked_at', 'license_domain', 'revoked_by_admin',
    ];

    protected $casts = [
        // FKs strict-int — sem isso, `$sub->user_id !== $actor->id` falha
        // silenciosamente quando PDO devolve string (depende de
        // PDO::ATTR_EMULATE_PREPARES, default MySQL = true).
        'user_id'              => 'integer',
        'product_id'           => 'integer',
        'order_id'             => 'integer',
        'cancel_at_period_end' => 'bool',
        'current_period_start' => 'datetime',
        'current_period_end'   => 'datetime',
        'started_at'           => 'datetime',
        'ended_at'             => 'datetime',
        'last_checked_at'      => 'datetime',
        'last_reminder_at'     => 'datetime',
        'expired_notified_at'  => 'datetime',
        'license_revoked_at'   => 'datetime',
        'revoked_by_admin'     => 'bool',
    ];

    public static function generateLicenseKey(): string
    {
        return 'mp_lic_' . bin2hex(random_bytes(20));
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }

    /**
     * Estados considerados "com acesso ativo". 'trialing' também libera o
     * uso. 'past_due' dá um grace period — deixamos acesso temporariamente
     * para o pagamento ser reprocessado pelo Stripe.
     */
    public const ACTIVE_STATUSES = ['active', 'trialing'];
    public const GRACE_STATUSES  = ['past_due'];

    public function isActive(): bool
    {
        return in_array($this->status, self::ACTIVE_STATUSES, true);
    }

    public function hasAccess(): bool
    {
        return in_array($this->status, [...self::ACTIVE_STATUSES, ...self::GRACE_STATUSES], true);
    }
}
