<?php

namespace Tests\Unit;

use Carbon\Carbon;
use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Database\Connection;
use Illuminate\Database\Schema\Blueprint;
use Mockery;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Api\Controller\Admin\DashboardStatsController;
use Ramon\Marketplace\Api\Controller\SellerStatsController;
use Ramon\Marketplace\Service\EnvelopeSecret;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Service\Product\TrendingScoreRefresher;
use Ramon\Marketplace\Service\SecureStorageUnavailableException;
use ReflectionMethod;
use Tests\Support\Database;

/**
 * Regressão da revisão de 08/10/2026 (v0.6.1): (1) par de assinatura de
 * licenças nunca é gerado sob a chave de envelope derivada da URL pública;
 * (2) receita diária agrupa por dia também em SQLite, onde `CAST(x AS DATE)`
 * devolve só o ano; (3) nenhum serviço recebe `ConnectionInterface` por
 * construtor.
 */
final class Review2026_10_08_ReviewFixesTest extends TestCase
{
    private const ROOT = __DIR__ . '/../..';

    /** Domínio da chave de envelope do par Ed25519 em LicenseSigner. */
    private const ENVELOPE_INFO = 'mp.sig.envelope';

    protected function tearDown(): void
    {
        Mockery::close();
    }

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

    /** Sem `marketplace_key` e com o auto-provisionamento desligado: modo legado fraco. */
    private function envelope(?string $marketplaceKey): EnvelopeSecret
    {
        $config = ['url' => 'https://example.test', 'marketplace_key_autoprovision' => false];
        if ($marketplaceKey !== null) {
            $config['marketplace_key'] = $marketplaceKey;
        }

        return new EnvelopeSecret(new Config($config), new NullLogger(), new Paths([
            'base' => sys_get_temp_dir(),
            'public' => sys_get_temp_dir(),
            'storage' => sys_get_temp_dir(),
            'vendor' => sys_get_temp_dir(),
        ]));
    }

    private function requireSodium(): void
    {
        if (! function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')) {
            $this->markTestSkipped('libsodium AEAD indisponível');
        }
    }

    public function test_signer_refuses_to_mint_keypair_under_weak_envelope_key(): void
    {
        $this->requireSodium();
        $settings = $this->settings();
        $signer = new LicenseSigner($settings, $this->envelope(null), new NullLogger());

        $this->assertSame('', $signer->sign('{"valid":true}'), 'resposta sai sem assinatura em vez de 500');
        $this->assertNull($settings->get('marketplace.sig_keypair_b64'), 'nenhuma chave privada gravada sob chave fraca');

        try {
            $signer->publicKeyBase64();
            $this->fail('o upload deve falhar em vez de embutir uma chave pública vazia no stub');
        } catch (SecureStorageUnavailableException $e) {
            $this->assertSame(LicenseSigner::WEAK_ENVELOPE_ERROR, $e->getMessage());
        }
        $this->assertNull($settings->get('marketplace.sig_keypair_b64'));
    }

    public function test_signer_keeps_serving_a_keypair_that_already_exists_under_the_weak_key(): void
    {
        $this->requireSodium();
        $settings = $this->settings();
        $envelope = $this->envelope(null);

        $pair = sodium_crypto_sign_keypair();
        $nonce = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
        $blob = 'enc:' . base64_encode($nonce . sodium_crypto_aead_xchacha20poly1305_ietf_encrypt(
            $pair,
            '',
            $nonce,
            $envelope->legacyKey(self::ENVELOPE_INFO)
        ));
        $settings->set('marketplace.sig_keypair_b64', $blob);

        $signer = new LicenseSigner($settings, $envelope, new NullLogger());
        $signature = base64_decode($signer->sign('payload'), true);

        $this->assertIsString($signature);
        $this->assertTrue(
            sodium_crypto_sign_verify_detached($signature, 'payload', sodium_crypto_sign_publickey($pair)),
            'licenças já vendidas continuam validando contra a chave pública embutida nos stubs'
        );
        $this->assertSame(base64_encode(sodium_crypto_sign_publickey($pair)), $signer->publicKeyBase64());
    }

    public function test_signer_mints_keypair_when_the_strong_key_exists(): void
    {
        $this->requireSodium();
        $settings = $this->settings();
        $signer = new LicenseSigner($settings, $this->envelope(base64_encode(random_bytes(32))), new NullLogger());

        $public = base64_decode($signer->publicKeyBase64(), true);
        $signature = base64_decode($signer->sign('payload'), true);

        $this->assertStringStartsWith('enc:', (string) $settings->get('marketplace.sig_keypair_b64'));
        $this->assertTrue(sodium_crypto_sign_verify_detached($signature, 'payload', $public));
    }

    public function test_stats_queries_do_not_cast_to_date(): void
    {
        foreach ([
            'src/Api/Controller/Admin/DashboardStatsController.php',
            'src/Api/Controller/SellerStatsController.php',
        ] as $file) {
            $this->assertDoesNotMatchRegularExpression('/CAST\([^)]*AS DATE\)/i', (string) file_get_contents(self::ROOT . '/' . $file), $file);
        }
    }

    public function test_daily_revenue_groups_by_day_on_sqlite(): void
    {
        $conn = Database::use('sqlite');
        if ($conn === null) {
            $this->markTestSkipped('pdo_sqlite indisponível');
        }
        [$dayA, $dayB] = $this->seedSales($conn);

        $admin = new DashboardStatsController(Mockery::mock(CacheRepository::class));
        $payload = (new ReflectionMethod($admin, 'buildPayload'))->invoke($admin);
        $this->assertSame(
            [[$dayA, 15.0, 2], [$dayB, 7.0, 1]],
            $this->dailyRows($payload['daily']),
            'uma linha por dia, não uma linha por ano'
        );

        $seller = new SellerStatsController(Mockery::mock(CacheRepository::class));
        $payload = (new ReflectionMethod($seller, 'build'))->invoke($seller, 7);
        $this->assertSame([[$dayA, 15.0, 2], [$dayB, 7.0, 1]], $this->dailyRows($payload['daily']));
    }

    /**
     * Dois pedidos pagos no dia A (10 + 5) e um no dia B (7), todos do vendedor 7.
     *
     * @return array{0: string, 1: string}
     */
    private function seedSales(Connection $conn): array
    {
        $schema = $conn->getSchemaBuilder();
        foreach (['marketplace_payouts', 'marketplace_order_items', 'marketplace_orders', 'marketplace_products'] as $table) {
            $schema->dropIfExists($table);
        }
        $schema->create('marketplace_products', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('seller_id')->nullable();
            $t->timestamps();
        });
        $schema->create('marketplace_orders', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('user_id')->nullable();
            $t->string('status')->default('Delivered');
            $t->string('payment_status');
            $t->decimal('total', 10, 2);
            $t->timestamps();
        });
        $schema->create('marketplace_order_items', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('order_id');
            $t->integer('product_id')->nullable();
            $t->string('product_name')->nullable();
            $t->integer('seller_id')->nullable();
            $t->integer('quantity')->default(1);
            $t->decimal('price', 10, 2);
            $t->decimal('seller_amount', 10, 2)->default(0);
            $t->timestamps();
        });
        $schema->create('marketplace_payouts', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('seller_id');
            $t->string('status');
            $t->decimal('amount', 10, 2);
            $t->timestamps();
        });

        $a = Carbon::now()->subDays(3)->startOfDay();
        $b = Carbon::now()->subDays(2)->startOfDay();
        $orders = [
            1 => [$a->copy()->setTime(9, 0), 10],
            2 => [$a->copy()->setTime(18, 30), 5],
            3 => [$b->copy()->setTime(11, 0), 7],
        ];
        foreach ($orders as $id => [$at, $total]) {
            $conn->table('marketplace_orders')->insert([
                'id' => $id, 'user_id' => 1, 'payment_status' => 'paid', 'total' => $total,
                'created_at' => $at->toDateTimeString(),
            ]);
            $conn->table('marketplace_order_items')->insert([
                'order_id' => $id, 'product_id' => 1, 'product_name' => 'P', 'seller_id' => 7,
                'quantity' => 1, 'price' => $total, 'seller_amount' => $total,
                'created_at' => $at->toDateTimeString(),
            ]);
        }

        return [$a->toDateString(), $b->toDateString()];
    }

    /**
     * @param  iterable<object> $daily
     * @return list<array{0: string, 1: float, 2: int}>
     */
    private function dailyRows(iterable $daily): array
    {
        $rows = [];
        foreach ($daily as $row) {
            $rows[] = [(string) $row->d, (float) $row->revenue, (int) $row->orders];
        }

        return $rows;
    }

    public function test_no_service_takes_the_raw_connection_through_its_constructor(): void
    {
        $offenders = [];
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(self::ROOT . '/src', \FilesystemIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if ($file->getExtension() !== 'php') {
                continue;
            }
            $path = $file->getPathname();
            // nosemgrep: flarum-v2-server-side-fetch -- $path vem do iterador sobre src/ do próprio repositório, nunca URL/input.
            $source = (string) file_get_contents($path);
            if (preg_match('/function __construct\([^)]*ConnectionInterface/s', $source)) {
                $offenders[] = $file->getFilename();
            }
        }

        $this->assertSame([], $offenders);
    }

    public function test_trending_refresher_runtime_path_uses_the_model_connection(): void
    {
        $conn = Database::use('sqlite');
        if ($conn === null) {
            $this->markTestSkipped('pdo_sqlite indisponível');
        }
        $schema = $conn->getSchemaBuilder();
        foreach (['marketplace_order_items', 'marketplace_orders', 'marketplace_products'] as $table) {
            $schema->dropIfExists($table);
        }
        $schema->create('marketplace_products', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('trending_score')->default(0);
            $t->timestamps();
        });
        $schema->create('marketplace_orders', function (Blueprint $t) {
            $t->increments('id');
            $t->string('payment_status')->nullable();
        });
        $schema->create('marketplace_order_items', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('order_id');
            $t->integer('product_id')->nullable();
            $t->timestamps();
        });
        $stamp = '2020-01-01 00:00:00';
        $conn->table('marketplace_products')->insert(['id' => 1, 'updated_at' => $stamp]);
        $conn->table('marketplace_orders')->insert(['id' => 10, 'payment_status' => 'paid']);
        $conn->table('marketplace_order_items')->insert([
            'order_id' => 10, 'product_id' => 1, 'created_at' => Carbon::now()->subDay()->toDateTimeString(),
        ]);

        $this->assertSame(0, (new \ReflectionClass(TrendingScoreRefresher::class))->getConstructor()?->getNumberOfParameters() ?? 0);
        $this->assertSame(1, (new TrendingScoreRefresher())->refresh());

        $product = $conn->table('marketplace_products')->where('id', 1)->first();
        $this->assertSame(1, (int) $product->trending_score);
        $this->assertSame($stamp, $product->updated_at, 'recalcular a pontuação não mexe em updated_at');
    }
}
