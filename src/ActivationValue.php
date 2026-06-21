<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * @property int         $id
 * @property int         $activation_id
 * @property int|null    $field_id
 * @property string      $label
 * @property string|null $value
 * @property string|null $image_path
 * @property int         $sort_order
 */
class ActivationValue extends AbstractModel
{
    public $timestamps = false;

    protected $table = 'marketplace_activation_values';

    protected $fillable = [
        'activation_id', 'field_id', 'label', 'value', 'image_path', 'sort_order',
    ];

    protected $casts = [
        'sort_order' => 'integer',
    ];

    public function activation()
    {
        return $this->belongsTo(OrderActivation::class, 'activation_id');
    }

    public function field()
    {
        return $this->belongsTo(ActivationField::class, 'field_id');
    }
}
