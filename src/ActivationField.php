<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * @property int         $id
 * @property int         $product_id
 * @property string      $label
 * @property string      $type                       text|textarea
 * @property bool        $allow_image                (legado — não usado pela UI atual)
 * @property string|null $instruction_image_path     manual visual anexado pelo admin
 * @property bool        $required
 * @property int         $sort_order
 */
class ActivationField extends AbstractModel
{
    protected $table = 'marketplace_activation_fields';

    protected $fillable = [
        'product_id', 'label', 'type', 'allow_image', 'instruction_image_path',
        'required', 'prompt_at_checkout', 'sort_order',
    ];

    protected $casts = [
        'allow_image'        => 'boolean',
        'required'           => 'boolean',
        'prompt_at_checkout' => 'boolean',
        'sort_order'         => 'integer',
    ];

    public function instructionImageUrl(): ?string
    {
        return $this->instruction_image_path
            ? '/assets/marketplace/activation/' . basename($this->instruction_image_path)
            : null;
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }
}
