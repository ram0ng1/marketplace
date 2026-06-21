<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * Cache de payloads de licença assinados. Indexado por hash da license_key
 * para que um vazamento do DB exponha apenas hashes, nunca as chaves brutas.
 *
 * @property int    $id
 * @property string $license_key_hash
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
        'license_key_hash', 'package', 'domain',
        'payload_b64', 'signature_b64', 'expires_at',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
    ];

    public static function hashKey(string $licenseKey): string
    {
        return hash('sha256', $licenseKey);
    }

    public function isFresh(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isFuture();
    }
}
