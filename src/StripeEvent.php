<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * Captura cada webhook recebido da Stripe para processamento assíncrono.
 * O ID é o `event_id` da Stripe (unique) — dedup estrutural.
 *
 * @property int     $id
 * @property string  $event_id
 * @property string  $event_type
 * @property string  $processing_status   queued | processing | done | failed
 * @property string  $raw_body
 * @property ?string $processing_error
 */
class StripeEvent extends AbstractModel
{
    protected $table = 'marketplace_stripe_events';

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];
}
