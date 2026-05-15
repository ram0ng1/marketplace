<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * @property int $id
 * @property int $category_id
 * @property string $name
 * @property string $slug
 * @property float $price
 * @property float $shipping_cost
 * @property int $stock
 * @property string $type
 * @property ?string $image
 * @property ?string $description
 * @property ?string $features
 * @property bool $active
 * @property int $views
 */
class Product extends AbstractModel
{
    protected $table = 'marketplace_products';

    protected $fillable = [
        'category_id', 'name', 'slug', 'price', 'price_yearly', 'shipping_cost', 'stock',
        'type', 'image', 'screenshots', 'description', 'features', 'active', 'visibility',
        'is_open_source', 'is_saas', 'unique_per_buyer', 'manual_activation',
        'package_name', 'billing_cycle', 'stripe_price_id', 'stripe_price_id_yearly', 'stripe_product_id',
    ];

    protected $casts = [
        'price'            => 'decimal:2',
        'price_yearly'     => 'decimal:2',
        'shipping_cost'    => 'decimal:2',
        'stock'            => 'int',
        'active'           => 'bool',
        'is_open_source'   => 'bool',
        'is_saas'          => 'bool',
        'unique_per_buyer'   => 'bool',
        'manual_activation'  => 'bool',
        'views'            => 'int',
        'screenshots'      => 'array',
    ];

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

    /**
     * Produto oferece os DOIS ciclos (cliente escolhe mensal/anual)?
     * Critério: tem price_yearly preenchido E billing_cycle é recorrente.
     * Se sim, no checkout o cliente vê um seletor; se não, usa só o ciclo
     * configurado em billing_cycle.
     */
    public function hasDualBilling(): bool
    {
        return $this->isSubscription()
            && $this->price_yearly !== null
            && (float) $this->price_yearly > 0
            && (float) $this->price > 0;
    }

    /** Preço aplicável a um ciclo escolhido pelo cliente. */
    public function priceFor(?string $cycle): float
    {
        if ($this->hasDualBilling() && $cycle === 'yearly') {
            return (float) $this->price_yearly;
        }
        return (float) $this->price;
    }

    /** Stripe Price ID aplicável a um ciclo escolhido pelo cliente. */
    public function stripePriceIdFor(?string $cycle): ?string
    {
        if ($this->hasDualBilling() && $cycle === 'yearly') {
            return $this->stripe_price_id_yearly ?: null;
        }
        return $this->stripe_price_id ?: null;
    }

    /**
     * SaaS = a license_key vai bater repetidamente na sua API. Comportamento
     * adicional disparado por essa flag:
     *   - cache TTL do validador injetado é menor (1h vs 6h)
     *   - resposta de /license/check inclui `saas: true` pro extension reagir
     *   - admin pode permitir mudança de servidor mais facilmente
     */
    public function hasManualActivation(): bool
    {
        return $this->type === 'service' && (bool) $this->manual_activation;
    }

    public function isSaas(): bool
    {
        return (bool) $this->is_saas;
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

    public function digital(): HasOne
    {
        return $this->hasOne(DigitalProduct::class, 'product_id');
    }

    public function digitalAssets(): HasMany
    {
        return $this->hasMany(DigitalAsset::class, 'product_id');
    }

    /** Quantidade de assets disponíveis no pool (não-claimed). */
    public function availableAssetsCount(): int
    {
        return (int) $this->digitalAssets()->whereNull('claimed_by_order_item_id')->count();
    }

    /** É um produto digital com pool de arquivos únicos por comprador? */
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

    /**
     * Produto Composer/Packagist: digital com package_name preenchido.
     * Distribuído via /api/marketplace/composer (require no projeto do
     * cliente), não como arquivo ZIP único. Pode ser ocultado da loja
     * pelo toggle marketplace.composer_enabled.
     */
    public function isComposer(): bool
    {
        return $this->isDigital() && ! empty($this->package_name);
    }

    /**
     * Produtos do tipo "serviço" (SaaS, acesso a API, consultoria, bot, etc.)
     * Cobrados por assinatura, mas SEM liberação de arquivo/download.
     */
    public function isService(): bool
    {
        return $this->type === 'service';
    }

    /**
     * Produto tem entrega de arquivo após a compra?
     * Só `digital` libera download. `service` é acesso; `physical` é entrega física.
     */
    public function hasDownloadableFile(): bool
    {
        return $this->type === 'digital';
    }

    public function averageRating(): float
    {
        return (float) $this->reviews()->where('approved', true)->avg('rating');
    }
}
