<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Loja de um vendedor no marketplace multivendedor. Distinto de
 * ProductOwnership (que trata da posse do COMPRADOR): aqui o vínculo é com
 * quem VENDE. Cada usuário tem no máximo uma loja (unique user_id).
 *
 * `stripe_account_id` guarda o id da conta Connect Standard (acct_…) em texto
 * plano — é um identificador, não um segredo, e precisa ser consultável para
 * casar o webhook account.updated. NUNCA exposto em serializer mesmo assim
 * (SellerPresenter só publica o booleano `connected`). `seller_id NULL` em
 * products/order_items = admin/legado.
 *
 * @property int $id
 * @property int $user_id
 * @property string $store_name
 * @property string $store_slug
 * @property ?string $bio
 * @property ?string $logo
 * @property string $status
 * @property bool $verified
 * @property ?string $stripe_account_id
 * @property bool $charges_enabled
 * @property bool $payouts_enabled
 * @property ?\Carbon\Carbon $stripe_connected_at
 * @property ?float $commission_rate
 * @property ?string $github_token
 * @property ?string $github_login
 * @property float $rating_avg
 * @property int $rating_count
 * @property ?\Carbon\Carbon $created_at
 * @property ?\Carbon\Carbon $updated_at
 * @property-read ?\Flarum\User\User $user
 * @property-read \Illuminate\Database\Eloquent\Collection<int, Product> $products
 * @property-read int|null $products_count
 */
class Seller extends AbstractModel
{
    protected $table = 'marketplace_sellers';

    public const STATUS_PENDING   = 'pending';
    public const STATUS_ACTIVE    = 'active';
    public const STATUS_SUSPENDED = 'suspended';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_ACTIVE,
        self::STATUS_SUSPENDED,
    ];

    protected $fillable = [
        'user_id', 'store_name', 'store_slug', 'bio', 'logo', 'status', 'verified',
        'stripe_account_id', 'charges_enabled', 'payouts_enabled', 'stripe_connected_at',
        'commission_rate', 'github_token', 'github_login', 'rating_avg', 'rating_count',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'user_id'             => 'integer',
        'verified'            => 'bool',
        'charges_enabled'     => 'bool',
        'payouts_enabled'     => 'bool',
        'stripe_connected_at' => 'datetime',
        'commission_rate'     => 'decimal:2',
        'rating_avg'          => 'decimal:2',
        'rating_count'        => 'int',
        'created_at'          => 'datetime',
        'updated_at'          => 'datetime',
    ];

    /** @return BelongsTo<\Flarum\User\User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return HasMany<Product, $this> */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'seller_id');
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    /** Conta Stripe vinculada (independe de payouts estarem liberados). */
    public function isConnected(): bool
    {
        return ! empty($this->stripe_account_id);
    }

    /** Pode receber repasses: conta conectada e payouts liberados pela Stripe. */
    public function canReceivePayouts(): bool
    {
        return $this->isConnected() && (bool) $this->payouts_enabled;
    }

    /** A loja do ator, ou null se ele não tem loja / é guest. */
    public static function forUser(?User $actor): ?self
    {
        if (! $actor || $actor->isGuest()) {
            return null;
        }
        return static::query()->where('user_id', $actor->id)->first();
    }
}
