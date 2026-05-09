<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * Cache de payloads assinados (Camada 1 — server entrega o "miolo").
 * Reassinatura é cara (Ed25519 ~1ms + serialize de array PHP); cachear
 * evita repetir o trabalho a cada call do mesmo cliente.
 *
 * @property int    $id
 * @property string $license_key
 * @property string $package
 * @property string $domain
 * @property string $payload_b64
 * @property string $signature_b64
 * @property \Carbon\Carbon|null $expires_at
 */
class LicensePayload extends AbstractModel
{
    protected $table = 'marketplace_license_payloads';

    protected $fillable = [
        'license_key', 'package', 'domain',
        'payload_b64', 'signature_b64', 'expires_at',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
    ];

    public function isFresh(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isFuture();
    }
}
