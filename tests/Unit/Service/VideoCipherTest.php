<?php

namespace Ramon\Marketplace\Tests\Unit\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Service\EnvelopeSecret;
use Ramon\Marketplace\Service\VideoCipher;

class VideoCipherTest extends TestCase
{
    private function envelope(Config $config): EnvelopeSecret
    {
        return new EnvelopeSecret($config, new NullLogger(), new Paths([
            'base' => sys_get_temp_dir(),
            'public' => sys_get_temp_dir(),
            'storage' => sys_get_temp_dir(),
            'vendor' => sys_get_temp_dir(),
        ]));
    }

    private function cipher(): VideoCipher
    {
        return new VideoCipher($this->envelope(new Config([
            'url' => 'https://example.test',
            'marketplace_key' => bin2hex(random_bytes(16)),
        ])));
    }

    private function tmp(): string
    {
        return sys_get_temp_dir() . '/mpvid_' . bin2hex(random_bytes(6)) . '.bin';
    }

    public function test_encrypt_then_decrypt_full_roundtrip(): void
    {
        $cipher = $this->cipher();
        if (! $cipher->available()) {
            $this->markTestSkipped('aes-256-gcm indisponível');
        }

        $plain = random_bytes(2_500_000);
        $src = $this->tmp();
        $dest = $this->tmp();
        file_put_contents($src, $plain);

        $fh = fopen($src, 'rb');
        $size = $cipher->encryptStreamToFile($fh, $dest);
        fclose($fh);

        $this->assertSame(strlen($plain), $size);

        $meta = $cipher->readHeader($dest);
        $this->assertNotNull($meta);
        $this->assertSame(strlen($plain), $meta[1]);

        $whole = '';
        for ($off = 0; $off < $size; $off += 1_048_576) {
            $whole .= $cipher->decryptRange($dest, $meta, $off, 1_048_576);
        }
        $this->assertSame($plain, $whole);

        @unlink($src);
        @unlink($dest);
    }

    public function test_decrypt_range_across_chunk_boundary(): void
    {
        $cipher = $this->cipher();
        if (! $cipher->available()) {
            $this->markTestSkipped('aes-256-gcm indisponível');
        }

        $plain = random_bytes(2_500_000);
        $src = $this->tmp();
        $dest = $this->tmp();
        file_put_contents($src, $plain);
        $fh = fopen($src, 'rb');
        $cipher->encryptStreamToFile($fh, $dest);
        fclose($fh);
        $meta = $cipher->readHeader($dest);

        $start = 1_048_576 - 100;
        $len = 500;
        $this->assertSame(substr($plain, $start, $len), $cipher->decryptRange($dest, $meta, $start, $len));

        $this->assertSame(substr($plain, 0, 64), $cipher->decryptRange($dest, $meta, 0, 64));

        $tailStart = strlen($plain) - 123;
        $this->assertSame(substr($plain, $tailStart), $cipher->decryptRange($dest, $meta, $tailStart, 9999));

        @unlink($src);
        @unlink($dest);
    }

    public function test_plaintext_file_is_not_detected_as_encrypted(): void
    {
        $cipher = $this->cipher();
        $dest = $this->tmp();
        file_put_contents($dest, 'not an MPV1 container at all, just raw bytes');
        $this->assertNull($cipher->readHeader($dest));
        @unlink($dest);
    }

    public function test_wrong_key_fails_to_decrypt(): void
    {
        $cipher = $this->cipher();
        if (! $cipher->available()) {
            $this->markTestSkipped('aes-256-gcm indisponível');
        }
        $plain = random_bytes(50_000);
        $src = $this->tmp();
        $dest = $this->tmp();
        file_put_contents($src, $plain);
        $fh = fopen($src, 'rb');
        $cipher->encryptStreamToFile($fh, $dest);
        fclose($fh);
        $meta = $cipher->readHeader($dest);

        $other = new VideoCipher($this->envelope(new Config([
            'url' => 'https://example.test',
            'marketplace_key' => bin2hex(random_bytes(16)),
        ])));
        $this->assertSame('', $other->decryptRange($dest, $meta, 0, 1000));

        @unlink($src);
        @unlink($dest);
    }
}
