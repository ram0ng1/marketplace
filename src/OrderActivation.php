<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * @property int         $id
 * @property int         $order_id
 * @property string|null $admin_notes
 * @property string      $status       pending|activated
 * @property int|null    $activated_by
 * @property \Carbon\Carbon|null $activated_at
 */
class OrderActivation extends AbstractModel
{
    protected $table = 'marketplace_order_activations';

    protected $fillable = [
        'order_id', 'admin_notes', 'status', 'activated_by', 'activated_at',
    ];

    protected $casts = [
        'activated_at' => 'datetime',
    ];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function values()
    {
        return $this->hasMany(ActivationValue::class, 'activation_id')->orderBy('sort_order');
    }
}
