<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * Cache de payloads assinados (Camada 1 — server entrega o "miolo").
 * Reassinatura é cara (Ed25519 ~1ms + serialize de array PHP); cachear
 * evita repetir o trabalho a cada call do mesmo cliente.
 *
 * Hardening F-016: o lookup é por `license_key_hash` (sha256 hex), não
 * pela license_key em plaintext. DB leak desta tabela vaza apenas hashes
 * — atacante precisaria brute-force pra obter chaves válidas. A coluna
 * `license_key` plaintext ainda existe transitoriamente para rollback;
 * código novo só lê/grava via hash. Migration futura pode dropar a
 * coluna plaintext depois de janela de estabilização.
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
