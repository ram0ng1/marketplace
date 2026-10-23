<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\Discussion\Discussion;
use Flarum\Group\Group;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * @property int $id
 * @property int $category_id
 * @property ?int $seller_id
 * @property string $name
 * @property string $slug
 * @property float $price
 * @property ?float $extended_price
 * @property ?float $sale_price
 * @property bool $sale_active
 * @property ?\Carbon\Carbon $sale_starts_at
 * @property ?\Carbon\Carbon $sale_ends_at
 * @property float $shipping_cost
 * @property int $stock
 * @property string $type
 * @property ?string $image
 * @property ?string $description
 * @property ?string $features
 * @property bool $active
 * @property bool $is_plan
 * @property bool $plan_notify
 * @property bool $plan_notify_admin
 * @property ?string $plan_email_subject
 * @property ?string $plan_email_body
 * @property ?int $plan_expiry_reminder_days
 * @property bool $plan_welcome_discussion
 * @property ?string $plan_welcome_title
 * @property ?string $plan_welcome_body
 * @property ?int $plan_welcome_tag_id
 * @property ?string $plan_welcome_dm
 * @property ?int $grants_group_id
 * @property ?string $plan_webhook_url
 * @property ?list<int> $plan_group_ids
 * @property ?string $plan_webhook_secret
 * @property ?list<string> $plan_webhook_events
 * @property ?list<int> $plan_grants_product_ids
 * @property ?int $plan_grants_bundle_id
 * @property int $views
 * @property ?int $book_id
 * @property bool $featured
 * @property bool $order_bump
 * @property ?bool $package_encrypt
 * @property ?\Carbon\Carbon $bumped_at
 * @property ?int $discussion_id
 * @property bool $plan_premium_bump
 * @property-read ?Book $linkedBook
 * @property-read ?Discussion $discussion
 * @property-read ?Seller $seller
 * @property-read \Illuminate\Database\Eloquent\Collection<int, Tag> $tags
 */
class Product extends AbstractModel
{
    protected $table = 'marketplace_products';

    protected $fillable = [
        'category_id', 'seller_id', 'name', 'slug', 'price', 'price_yearly', 'extended_price',
        'sale_price', 'sale_active', 'sale_starts_at', 'sale_ends_at', 'shipping_cost', 'stock',
        'type', 'image', 'screenshots', 'description', 'features', 'active', 'visibility',
        'is_open_source', 'is_saas', 'unique_per_buyer', 'manual_activation', 'featured', 'order_bump',
        'package_name', 'package_encrypt', 'course_id', 'book_id', 'github_repo', 'github_permission',
        'billing_cycle', 'stripe_price_id', 'stripe_price_id_yearly', 'stripe_product_id',
        'grants_group_id', 'plan_webhook_url', 'is_plan', 'plan_notify',
        'plan_notify_admin', 'plan_email_subject', 'plan_email_body',
        'plan_group_ids', 'plan_webhook_secret', 'plan_webhook_events',
        'plan_expiry_reminder_days', 'plan_welcome_discussion', 'plan_welcome_title',
        'plan_welcome_body', 'plan_welcome_tag_id', 'plan_welcome_dm',
        'plan_grants_product_ids', 'plan_grants_bundle_id', 'discussion_id', 'bumped_at',
        'plan_premium_bump',
    ];

    protected $casts = [
        'price'            => 'decimal:2',
        'price_yearly'     => 'decimal:2',
        'extended_price'   => 'decimal:2',
        'sale_price'       => 'decimal:2',
        'sale_active'      => 'bool',
        'sale_starts_at'   => 'datetime',
        'sale_ends_at'     => 'datetime',
        'shipping_cost'    => 'decimal:2',
        'stock'            => 'int',
        'active'           => 'bool',
        'featured'         => 'bool',
        'order_bump'       => 'bool',
        'is_open_source'   => 'bool',
        'is_saas'          => 'bool',
        'package_encrypt'  => 'bool',
        'unique_per_buyer'   => 'bool',
        'manual_activation'  => 'bool',
        'is_plan'            => 'bool',
        'plan_notify'        => 'bool',
        'plan_notify_admin'  => 'bool',
        'plan_expiry_reminder_days' => 'int',
        'plan_welcome_discussion'   => 'bool',
        'plan_welcome_tag_id'       => 'int',
        'views'            => 'int',
        'screenshots'      => 'array',
        'plan_group_ids'     => 'array',
        'plan_webhook_events'=> 'array',
        'plan_grants_product_ids' => 'array',
        'plan_grants_bundle_id'   => 'int',
        'github_readme_fetched_at' => 'datetime',
        'bumped_at'        => 'datetime',
        'discussion_id'    => 'int',
        'plan_premium_bump' => 'bool',
        'trending_score'   => 'int',
    ];

    /**
     * Todo produto novo nasce "bumpado" no momento da criação, para entrar na
     * ordenação por bumped_at (recentes = subidos há menos tempo) sem depender
     * de cada caminho de criação setar o campo.
     */
    protected static function booted(): void
    {
        static::creating(function (Product $product) {
            if ($product->bumped_at === null) {
                $product->bumped_at = \Carbon\Carbon::now();
            }
        });
    }

    public const VISIBILITY_PUBLIC   = 'public';
    public const VISIBILITY_PRIVATE  = 'private';
    public const VISIBILITY_UNLISTED = 'unlisted';

    public function isPrivate(): bool
    {
        return $this->visibility === self::VISIBILITY_PRIVATE;
    }

    public function invites(): HasMany
    {
        return $this->hasMany(ProductInvite::class, 'product_id');
    }

    public function hasDualBilling(): bool
    {
        return $this->isSubscription()
            && $this->price_yearly !== null
            && (float) $this->price_yearly > 0
            && (float) $this->price > 0;
    }

    /**
     * Ciclo efetivo de um item: em dual-billing, o ciclo escolhido pelo
     * cliente quando válido, senão o billing_cycle do produto (um produto
     * anual sem ciclo explícito é anual, nunca mensal). Fora de dual-billing
     * devolve sempre o billing_cycle.
     */
    public function resolveCycle(?string $cycle): ?string
    {
        if ($this->hasDualBilling() && in_array($cycle, ['monthly', 'yearly'], true)) {
            return $cycle;
        }
        return $this->billing_cycle;
    }

    public function priceFor(?string $cycle): float
    {
        if ($this->hasDualBilling() && $this->resolveCycle($cycle) === 'yearly') {
            return (float) $this->price_yearly;
        }
        if ($this->isOnSale()) {
            return (float) $this->sale_price;
        }
        return (float) $this->price;
    }

    /**
     * Promoção ativa: toggle `sale_active` ligado, preço promocional menor que
     * o normal, dentro da janela configurada (start/end opcionais). Só em
     * produto de compra única. O toggle é a chave mestra: sem ele, preço e
     * datas ficam salvos mas não valem.
     */
    public function isOnSale(): bool
    {
        if (! $this->sale_active || $this->isSubscription() || $this->sale_price === null) {
            return false;
        }
        $sale = (float) $this->sale_price;
        if ($sale <= 0 || $sale >= (float) $this->price) {
            return false;
        }
        $now = \Carbon\Carbon::now();
        if ($this->sale_starts_at !== null && $now->lt($this->sale_starts_at)) {
            return false;
        }
        if ($this->sale_ends_at !== null && $now->gt($this->sale_ends_at)) {
            return false;
        }
        return true;
    }

    /**
     * Estado da promoção para a UI: off (toggle desligado ou sem preço),
     * scheduled (começa no futuro), active, ended (janela passou).
     */
    public function saleStatus(): string
    {
        if (! $this->sale_active || $this->sale_price === null) {
            return 'off';
        }
        $now = \Carbon\Carbon::now();
        if ($this->sale_ends_at !== null && $now->gt($this->sale_ends_at)) {
            return 'ended';
        }
        if ($this->sale_starts_at !== null && $now->lt($this->sale_starts_at)) {
            return 'scheduled';
        }
        return 'active';
    }

    /**
     * Desliga o toggle das promoções cuja data de término já passou. Chamado
     * pelo comando agendado e, de forma preguiçosa, pela listagem do admin —
     * assim o toggle aparece desligado mesmo sem cron. Idempotente: só afeta
     * linhas ainda ligadas. Devolve quantas desligou.
     */
    public static function deactivateExpiredSales(): int
    {
        return static::query()
            ->where('sale_active', true)
            ->whereNotNull('sale_ends_at')
            ->where('sale_ends_at', '<', \Carbon\Carbon::now())
            ->update(['sale_active' => false]);
    }

    /**
     * Normaliza a data de janela vinda do form. O front manda ISO 8601 em UTC
     * (`toISOString()`), mas aceitamos também `Y-m-d\TH:i` legado (tratado
     * como UTC). Vazio/inválido vira null. O servidor roda em UTC (Flarum fixa
     * o timezone no boot), então guardar em UTC evita o deslocamento que fazia
     * uma promoção "começando agora" só valer horas depois.
     */
    public static function parseSaleDate(mixed $value): ?\Carbon\Carbon
    {
        if ($value === null || $value === '' || $value === false) {
            return null;
        }
        if ($value instanceof \DateTimeInterface) {
            return \Carbon\Carbon::instance($value)->setTimezone('UTC');
        }
        try {
            return \Carbon\Carbon::parse((string) $value, 'UTC')->setTimezone('UTC');
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Produto oferece licença Estendida (extended_price configurado). Só faz
     * sentido em produto de compra única (não-assinatura).
     */
    public function hasExtendedLicense(): bool
    {
        return ! $this->isSubscription()
            && $this->extended_price !== null
            && (float) $this->extended_price > 0;
    }

    /**
     * Preço efetivo por licença: Estendida quando escolhida e disponível; senão
     * cai no preço por ciclo. Fonte ÚNICA do preço cobrado (cart, order item,
     * Stripe leem daqui via OrderItem->price).
     */
    public function priceForLicense(?string $cycle, ?string $licenseType): float
    {
        if ($licenseType === 'extended' && $this->hasExtendedLicense()) {
            return (float) $this->extended_price;
        }
        return $this->priceFor($cycle);
    }

    public function stripePriceIdFor(?string $cycle): ?string
    {
        if ($this->hasDualBilling() && $this->resolveCycle($cycle) === 'yearly') {
            return $this->stripe_price_id_yearly ?: null;
        }
        return $this->stripe_price_id ?: null;
    }

    public function hasManualActivation(): bool
    {
        return $this->type === 'service' && (bool) $this->manual_activation;
    }

    public function isSaas(): bool
    {
        return (bool) $this->is_saas;
    }

    /**
     * Se o ZIP entregue deve passar pela ofuscação/cifragem de PHP. Default
     * `true` quando a coluna está ausente/null (linhas anteriores à migração
     * `package_encrypt`), preservando o comportamento legado.
     */
    public function shouldEncryptPackage(): bool
    {
        return $this->package_encrypt === null ? true : (bool) $this->package_encrypt;
    }

    public function isFree(): bool
    {
        return (bool) $this->is_open_source || (float) $this->price <= 0;
    }

    public function isSubscription(): bool
    {
        return in_array($this->billing_cycle, ['monthly', 'yearly'], true);
    }

    public function subscriptions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Subscription::class, 'product_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    /**
     * Grupo do Flarum concedido por um plano (is_plan). Exposto como
     * relacionamento JSON:API `grantsGroup` no PlanResource.
     *
     * @return BelongsTo<Group, $this>
     */
    public function grantsGroup(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'grants_group_id');
    }

    /**
     * @return \Illuminate\Database\Eloquent\Relations\BelongsToMany<Tag, $this>
     */
    public function tags(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Tag::class, 'marketplace_product_tag', 'product_id', 'tag_id');
    }

    /**
     * Vendedor dono do produto. NULL = produto do admin/legado.
     *
     * @return BelongsTo<Seller, $this>
     */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class, 'seller_id');
    }

    /** Produto do admin/plataforma (sem vendedor associado). */
    public function isPlatformOwned(): bool
    {
        return $this->seller_id === null;
    }

    /**
     * Discussão do fórum vinculada (opcional). Ao dar bump no produto, essa
     * discussão também flutua no topo. NULL = sem vínculo.
     *
     * @return BelongsTo<Discussion, $this>
     */
    public function discussion(): BelongsTo
    {
        return $this->belongsTo(Discussion::class, 'discussion_id');
    }

    public function digital(): HasOne
    {
        return $this->hasOne(DigitalProduct::class, 'product_id');
    }

    public function linkedCourse(): BelongsTo
    {
        return $this->belongsTo(Course::class, 'course_id');
    }

    /** @return BelongsTo<Book, $this> */
    public function linkedBook(): BelongsTo
    {
        return $this->belongsTo(Book::class, 'book_id');
    }

    /**
     * Bundle cujos produtos este plano concede enquanto ativo. NULL = sem bundle.
     *
     * @return BelongsTo<Bundle, $this>
     */
    public function linkedGrantBundle(): BelongsTo
    {
        return $this->belongsTo(Bundle::class, 'plan_grants_bundle_id');
    }

    public function digitalAssets(): HasMany
    {
        return $this->hasMany(DigitalAsset::class, 'product_id');
    }

    public function availableAssetsCount(): int
    {
        return (int) $this->digitalAssets()->whereNull('claimed_by_order_item_id')->count();
    }

    public function isUniquePerBuyer(): bool
    {
        return $this->isDigital() && (bool) $this->unique_per_buyer;
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class, 'product_id');
    }

    public function isPhysical(): bool
    {
        return $this->type === 'physical';
    }

    public function isDigital(): bool
    {
        return $this->type === 'digital';
    }

    public function isComposer(): bool
    {
        return $this->isDigital() && ! empty($this->package_name);
    }

    public function isGithubBacked(): bool
    {
        return $this->isComposer() && ! empty($this->github_repo);
    }

    public function isService(): bool
    {
        return $this->type === 'service';
    }

    public function hasCourse(): bool
    {
        return $this->course_id !== null;
    }

    public function hasDownloadableFile(): bool
    {
        return $this->type === 'digital';
    }

    public function averageRating(): float
    {
        // Prefere o agregado eager-loaded (`withAvg([... 'rating_avg'], 'rating')`),
        // presente na listagem e — após a correção nos controllers — também na
        // página de detalhe e no OgMeta. array_key_exists distingue "carregado
        // como null (sem reviews aprovadas → 0)" de "não carregado", evitando a
        // query ao vivo por página. Sem o eager-load, cai no COUNT/AVG original.
        $attributes = $this->getAttributes();
        if (array_key_exists('rating_avg', $attributes)) {
            return (float) $attributes['rating_avg'];
        }

        return (float) $this->reviews()->where('approved', true)->avg('rating');
    }
}
