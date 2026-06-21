<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;

/**
 * @property int    $id
 * @property string $license_key
 * @property string $domain
 * @property string $source           'auto' | 'admin'
 * @property bool   $blocked
 * @property string|null $first_ip
 * @property string|null $last_ip
 * @property \Carbon\Carbon|null $first_seen_at
 * @property \Carbon\Carbon|null $last_seen_at
 * @property int    $check_count
 */
class LicenseDomain extends AbstractModel
{
    protected $table = 'marketplace_license_domains';

    protected $fillable = [
        'license_key', 'domain', 'source', 'blocked',
        'first_ip', 'last_ip', 'first_seen_at', 'last_seen_at', 'check_count',
    ];

    protected $casts = [
        'blocked'        => 'boolean',
        'check_count'    => 'integer',
        'first_seen_at'  => 'datetime',
        'last_seen_at'   => 'datetime',
    ];
}
