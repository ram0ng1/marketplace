<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $order_item_id
 * @property ?int $user_id
 * @property ?string $ip
 * @property \Carbon\Carbon $downloaded_at
 */
class DownloadLog extends AbstractModel
{
    protected $table = 'marketplace_download_logs';

    public $timestamps = false;

    protected $fillable = ['order_item_id', 'user_id', 'ip', 'downloaded_at'];

    protected $casts = ['downloaded_at' => 'datetime'];

    public function orderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class, 'order_item_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
