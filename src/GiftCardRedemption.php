<?php

namespace Ramon\Marketplace;

use Carbon\Carbon;
use Flarum\Database\AbstractModel;

/**
 * @property int $id
 * @property int $gift_card_id
 * @property int $order_id
 * @property float $amount
 * @property ?Carbon $created_at
 */
class GiftCardRedemption extends AbstractModel
{
    protected $table = 'marketplace_gift_card_redemptions';

    public $timestamps = false;

    protected $fillable = [
        'gift_card_id', 'order_id', 'amount', 'created_at',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'gift_card_id' => 'int',
        'order_id'     => 'int',
        'amount'       => 'decimal:2',
        'created_at'   => 'datetime',
    ];
}
