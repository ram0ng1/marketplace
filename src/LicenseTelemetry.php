<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * Append-only: cada chamada bem ou mal-sucedida ao /license/check
 * grava uma linha. Auditoria + heurística de auto-revoke.
 *
 * @property int    $id
 * @property string $license_key_hint    sha256(key) truncado em 16 chars
 * @property string|null $domain
 * @property string|null $ip
 * @property string|null $user_agent
 * @property string|null $php_version
 * @property string|null $flarum_version
 * @property string|null $package
 * @property string|null $result
 * @property \Carbon\Carbon $recorded_at
 */
class LicenseTelemetry extends AbstractModel
{
    protected $table = 'marketplace_license_telemetry';

    public $timestamps = false;

    protected $fillable = [
        'license_key_hint', 'domain', 'ip', 'user_agent',
        'php_version', 'flarum_version', 'package', 'result', 'recorded_at',
    ];

    protected $casts = [
        'recorded_at' => 'datetime',
    ];

    public static function hint(string $key): string
    {
        return substr(hash('sha256', $key), 0, 16);
    }

    public static function truncateIp(?string $ip): ?string
    {
        if (! is_string($ip) || $ip === '') return null;
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            $parts = explode('.', $ip);
            if (count($parts) === 4) {
                $parts[3] = '0';
                return implode('.', $parts);
            }
        }
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6)) {
            $packed = @inet_pton($ip);
            if ($packed !== false) {
                $masked = substr($packed, 0, 6) . str_repeat("\x00", 10);
                $out = @inet_ntop($masked);
                if (is_string($out)) return $out;
            }
        }
        return null;
    }
}
