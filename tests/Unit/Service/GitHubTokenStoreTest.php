<?php

namespace Tests\Unit\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Flarum\Settings\SettingsRepositoryInterface;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Service\EnvelopeSecret;
use Ramon\Marketplace\Service\GitHubTokenStore;

final class GitHubTokenStoreTest extends TestCase
{
    private function settings(): SettingsRepositoryInterface
    {
        return new class implements SettingsRepositoryInterface {
            /** @var array<string, mixed> */
            public array $store = [];
            public function all(): array { return $this->store; }
            public function get(string $key, mixed $default = null): mixed { return $this->store[$key] ?? $default; }
            public function set(string $key, mixed $value): void { $this->store[$key] = $value; }
            public function delete(string $key): void { unset($this->store[$key]); }
        };
    }

    private function store(SettingsRepositoryInterface $settings): GitHubTokenStore
    {
        $config = new Config([
            'url' => 'https://example.test',
            'marketplace_key' => bin2hex(random_bytes(16)),
        ]);
        $envelope = new EnvelopeSecret($config, new NullLogger(), new Paths([
            'base' => sys_get_temp_dir(),
            'public' => sys_get_temp_dir(),
            'storage' => sys_get_temp_dir(),
            'vendor' => sys_get_temp_dir(),
        ]));

        return new GitHubTokenStore($settings, $envelope, new NullLogger());
    }

    public function test_set_encrypts_at_rest_and_get_roundtrips(): void
    {
        $settings = $this->settings();
        $store = $this->store($settings);

        if (! function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')) {
            $this->markTestSkipped('libsodium AEAD indisponível');
        }

        $store->set('ghp_secrettoken123');

        $raw = (string) $settings->get('marketplace.github_token');
        $this->assertStringStartsWith('enc:', $raw, 'token deve ficar cifrado em repouso');
        $this->assertStringNotContainsString('ghp_secrettoken123', $raw);
        $this->assertSame('ghp_secrettoken123', $store->get());
    }

    public function test_legacy_plaintext_is_read_transparently(): void
    {
        $settings = $this->settings();
        $settings->set('marketplace.github_token', 'ghp_legacyplain');
        $store = $this->store($settings);

        $this->assertSame('ghp_legacyplain', $store->get());
    }

    public function test_empty_token_clears(): void
    {
        $settings = $this->settings();
        $store = $this->store($settings);
        $store->set('');
        $this->assertSame('', $store->get());
        $this->assertSame('', (string) $settings->get('marketplace.github_token'));
    }
}
