<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Registro de cada e-mail enviado pelo MarketplaceMailer. Permite que o
 * admin veja, por cliente, todo o histórico de notificações disparadas.
 *
 * @property int     $id
 * @property ?int    $user_id
 * @property string  $email
 * @property string  $type           renewal_reminder | expired | welcome | manual
 * @property string  $subject
 * @property ?string $body
 * @property ?string $related_type   subscription | order
 * @property ?int    $related_id
 * @property string  $status         sent | failed
 * @property ?string $error
 */
class NotificationLog extends AbstractModel
{
    protected $table = 'marketplace_notifications';

    public $timestamps = true;
    const UPDATED_AT = null;

    protected $fillable = [
        'user_id', 'email', 'type', 'subject', 'body',
        'related_type', 'related_id', 'status', 'error',
    ];

    protected $casts = [
        'created_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
