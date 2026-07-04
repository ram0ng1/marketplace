<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Linha de repasse ao vendedor — um registro por (pedido, vendedor), criado
 * pelo SellerSettlement quando o pedido é pago. É a fonte de verdade local do
 * status do Transfer e o ponto de idempotência (UNIQUE order_id+seller_id).
 *
 * @property int $id
 * @property int $order_id
 * @property int $seller_id
 * @property float $amount
 * @property float $application_fee_amount
 * @property string $currency
 * @property string $status
 * @property ?\Carbon\Carbon $release_at
 * @property ?string $stripe_transfer_id
 * @property ?string $stripe_payout_id
 * @property ?string $error
 * @property ?\Carbon\Carbon $created_at
 * @property ?\Carbon\Carbon $updated_at
 * @property-read ?Seller $seller
 * @property-read ?Order $order
 */
class MarketplacePayout extends AbstractModel
{
    protected $table = 'marketplace_payouts';

    public const STATUS_HELD      = 'held';
    public const STATUS_PAYING    = 'paying';
    public const STATUS_PAID      = 'paid';
    public const STATUS_FAILED    = 'failed';
    public const STATUS_REVERSED  = 'reversed';
    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'order_id', 'seller_id', 'amount', 'application_fee_amount',
        'currency', 'status', 'release_at', 'stripe_transfer_id', 'stripe_payout_id', 'error',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'order_id'               => 'integer',
        'seller_id'              => 'integer',
        'amount'                 => 'decimal:2',
        'application_fee_amount' => 'decimal:2',
        'release_at'             => 'datetime',
        'created_at'             => 'datetime',
        'updated_at'             => 'datetime',
    ];

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }

    /** @return BelongsTo<Seller, $this> */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(Seller::class, 'seller_id');
    }

    public function isSettled(): bool
    {
        return $this->status === self::STATUS_PAID;
    }
}
