<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Ramon\Marketplace\LicensePayload;
use Ramon\Marketplace\Product;

class LicensePayloadBuilder
{
    public function __construct(
        protected LicenseSigner $signer,
        protected SettingsRepositoryInterface $settings,
    ) {}

    /**
     * declarados no produto (extensão "leve", sem dados server-side).
     *
     * @return array{payload: string, signature: string, expires_at: Carbon}|null
     */
    public function build(
        ?Product $product,
        string $licenseKey,
        string $package,
        string $domain
    ): ?array {
        if (! $product) return null;
        if ($package === '') return null;

        $serverData = $this->collectServerData($product, $licenseKey);
        if (empty($serverData)) {
            return null;
        }

        $ttl = max(300, (int) $this->settings->get('marketplace.license_payload_ttl', '3600'));
        $now = time();

        $body = [
            'v'          => 1,
            'package'    => $package,
            'domain'     => $domain,
            'license'    => substr(hash('sha256', $licenseKey), 0, 32),
            'issued_at'  => $now,
            'expires_at' => $now + $ttl,
            'data'       => $serverData,
            'nonce'      => bin2hex(random_bytes(8)),
        ];

        $payload   = json_encode($body, JSON_UNESCAPED_SLASHES);
        $signature = $this->signer->sign($payload);

        try {
            LicensePayload::updateOrCreate(
                [
                    'license_key_hash' => LicensePayload::hashKey($licenseKey),
                    'package'          => $package,
                    'domain'           => $domain,
                ],
                [
                    'payload_b64'   => base64_encode($payload),
                    'signature_b64' => $signature,
                    'expires_at'    => Carbon::createFromTimestamp($body['expires_at']),
                ]
            );
        } catch (\Throwable) {
        }

        return [
            'payload'    => $payload,
            'signature'  => $signature,
            'expires_at' => Carbon::createFromTimestamp($body['expires_at']),
        ];
    }

    /**
     * Devolve um payload assinado em cache ou cria um novo quando o cache
     * está stale/ausente.
     *
     * @return array{payload: string, signature: string, expires_at: Carbon}|null
     */
    public function getOrBuild(
        ?Product $product,
        string $licenseKey,
        string $package,
        string $domain
    ): ?array {
        $cached = LicensePayload::where('license_key_hash', LicensePayload::hashKey($licenseKey))
            ->where('package', $package)
            ->where('domain', $domain)
            ->first();

        if ($cached && $cached->isFresh()) {
            return [
                'payload'    => base64_decode($cached->payload_b64),
                'signature'  => $cached->signature_b64,
                'expires_at' => $cached->expires_at,
            ];
        }

        return $this->build($product, $licenseKey, $package, $domain);
    }

    protected function collectServerData(Product $product, string $licenseKey = ''): array
    {
        $data = [];

        $price = (float) $product->price;
        $data['tier'] = match (true) {
            $price >= 100 => 'pro',
            $price >= 30  => 'plus',
            default       => 'starter',
        };

        if (method_exists($product, 'isSaas')) {
            $data['saas'] = (bool) $product->isSaas();
        }

        try {
            $product->loadMissing('digital');
            if ($product->digital?->version) {
                $data['version'] = $product->digital->version;
            }
        } catch (\Throwable) {
        }

        if (isset($product->payload_secret) && $product->payload_secret && $licenseKey !== '') {
            $master = $this->masterPayloadSecret();
            if ($master !== '') {
                $data['secret'] = hash_hmac('sha256', $licenseKey . '|' . $product->id, $master);
            }
        }

        return $data;
    }

    protected function masterPayloadSecret(): string
    {
        $key = 'marketplace.payload_master_secret';
        $val = (string) $this->settings->get($key, '');
        if ($val !== '' && strlen($val) >= 32) return $val;
        $val = bin2hex(random_bytes(32));
        $this->settings->set($key, $val);
        return $val;
    }
}
