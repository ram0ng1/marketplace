<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Flarum\Settings\SettingsRepositoryInterface;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Service\EnvelopeSecret;
use Ramon\Marketplace\Service\TicketLinkSigner;

/**
 * Regressão do downgrade de assinatura: o verify() amarra o HMAC ao asset
 * id e NÃO aceita mais o formato legacy `token|expires` (sem id). Sem isso,
 * um link/token de um asset poderia ser reusado contra outro asset.
 */
#[Group('security')]
final class TicketLinkSignerTest extends TestCase
{
    private string $secret;

    private function signer(): TicketLinkSigner
    {
        $this->secret = str_repeat('a', 64);
        $settings = Mockery::mock(SettingsRepositoryInterface::class);
        $settings->shouldReceive('get')->with('marketplace.ticket_signing_secret')->andReturn($this->secret);
        $settings->shouldReceive('get')->with('marketplace.ticket_link_ttl', '360')->andReturn('360');
        $settings->shouldReceive('set')->withAnyArgs()->andReturnNull();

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

        return new TicketLinkSigner($settings, $envelope);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    public function test_id_bound_signature_verifies(): void
    {
        $signer = $this->signer();
        $params = $signer->signParams('lesson_5', 5);

        $this->assertTrue($signer->verify($params['token'], $params['expires'], $params['sig'], 5));
    }

    public function test_legacy_unbound_signature_is_rejected(): void
    {
        $signer = $this->signer();
        $expires = time() + 300;
        $legacy = hash_hmac('sha256', 'lesson_5|' . $expires, $this->secret);

        $this->assertFalse($signer->verify('lesson_5', $expires, $legacy, 5));
        $this->assertFalse($signer->verify('lesson_5', $expires, $legacy, null));
    }

    public function test_signature_minted_for_one_asset_does_not_verify_for_another(): void
    {
        $signer = $this->signer();
        $params = $signer->signParams('asset_token', 5);

        $this->assertFalse($signer->verify('asset_token', $params['expires'], $params['sig'], 6));
    }

    public function test_expired_link_is_rejected(): void
    {
        $signer = $this->signer();
        $expires = time() - 10;
        $sig = hash_hmac('sha256', 'lesson_1|' . $expires . '|1', $this->secret);

        $this->assertFalse($signer->verify('lesson_1', $expires, $sig, 1));
    }
}
