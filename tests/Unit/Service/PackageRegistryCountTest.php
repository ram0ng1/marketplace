<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Flarum\User\User;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Database\Schema\Blueprint;
use Mockery;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\PackageRegistry;
use Tests\Support\Database;

/**
 * `countForUser()` alimenta o card de pacotes do hub sem hidratar modelos; tem
 * que concordar com `itemsForUser()->count()`, que é a regra de verdade usada
 * pelo packages.json do Composer.
 */
final class PackageRegistryCountTest extends TestCase
{
    private \Illuminate\Database\Connection $conn;

    protected function setUp(): void
    {
        parent::setUp();

        $conn = Database::use('sqlite');
        if ($conn === null) {
            $this->markTestSkipped('SQLite connection unavailable.');
        }
        $this->conn = $conn;

        $schema = $conn->getSchemaBuilder();
        foreach (['marketplace_subscriptions', 'marketplace_order_items', 'marketplace_orders', 'marketplace_digital_products', 'marketplace_products'] as $t) {
            $schema->dropIfExists($t);
        }

        $schema->create('marketplace_products', function (Blueprint $t) {
            $t->increments('id');
            $t->string('name')->default('p');
            $t->string('type')->default('digital');
            $t->string('package_name')->nullable();
            $t->string('billing_cycle')->nullable();
            $t->timestamps();
        });
        $schema->create('marketplace_digital_products', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('product_id');
        });
        $schema->create('marketplace_orders', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('user_id');
            $t->string('payment_status');
            $t->string('status');
            $t->timestamps();
        });
        $schema->create('marketplace_order_items', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('order_id');
            $t->integer('product_id');
            $t->string('product_type')->default('digital');
            $t->dateTime('license_revoked_at')->nullable();
            $t->timestamps();
        });
        $schema->create('marketplace_subscriptions', function (Blueprint $t) {
            $t->increments('id');
            $t->integer('user_id');
            $t->integer('product_id');
            $t->integer('order_id')->nullable();
            $t->string('status');
            $t->timestamps();
        });

        $conn->table('marketplace_products')->insert([
            ['id' => 1, 'package_name' => 'acme/a', 'billing_cycle' => 'one_time'],
            ['id' => 2, 'package_name' => 'acme/a', 'billing_cycle' => null],
            ['id' => 3, 'package_name' => 'acme/b', 'billing_cycle' => 'monthly'],
            ['id' => 4, 'package_name' => 'acme/c', 'billing_cycle' => 'one_time'],
            ['id' => 5, 'package_name' => null, 'billing_cycle' => 'one_time'],
            ['id' => 6, 'package_name' => 'acme/d', 'billing_cycle' => 'monthly'],
            ['id' => 7, 'package_name' => 'acme/e', 'billing_cycle' => 'one_time'],
            ['id' => 8, 'package_name' => 'acme/f', 'billing_cycle' => 'monthly'],
        ]);
        $conn->table('marketplace_orders')->insert([
            ['id' => 1, 'user_id' => 9, 'payment_status' => 'paid', 'status' => 'Delivered'],
            ['id' => 2, 'user_id' => 9, 'payment_status' => 'paid', 'status' => 'Refunded'],
            ['id' => 3, 'user_id' => 9, 'payment_status' => 'pending', 'status' => 'Pending'],
            ['id' => 4, 'user_id' => 9, 'payment_status' => 'paid', 'status' => 'Delivered'],
            ['id' => 5, 'user_id' => 8, 'payment_status' => 'paid', 'status' => 'Delivered'],
        ]);
        $conn->table('marketplace_order_items')->insert([
            ['order_id' => 1, 'product_id' => 1, 'product_type' => 'digital', 'license_revoked_at' => null],
            ['order_id' => 1, 'product_id' => 2, 'product_type' => 'digital', 'license_revoked_at' => null],
            ['order_id' => 1, 'product_id' => 3, 'product_type' => 'digital', 'license_revoked_at' => null],
            ['order_id' => 1, 'product_id' => 5, 'product_type' => 'digital', 'license_revoked_at' => null],
            ['order_id' => 1, 'product_id' => 7, 'product_type' => 'digital', 'license_revoked_at' => '2026-01-01 00:00:00'],
            ['order_id' => 2, 'product_id' => 4, 'product_type' => 'digital', 'license_revoked_at' => null],
            ['order_id' => 3, 'product_id' => 4, 'product_type' => 'digital', 'license_revoked_at' => null],
            ['order_id' => 4, 'product_id' => 6, 'product_type' => 'digital', 'license_revoked_at' => null],
            ['order_id' => 5, 'product_id' => 4, 'product_type' => 'digital', 'license_revoked_at' => null],
        ]);
        $conn->table('marketplace_subscriptions')->insert([
            ['user_id' => 9, 'product_id' => 6, 'order_id' => 4, 'status' => 'active'],
            ['user_id' => 9, 'product_id' => 8, 'order_id' => 4, 'status' => 'active'],
            ['user_id' => 9, 'product_id' => 3, 'order_id' => 1, 'status' => 'canceled'],
        ]);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    public function test_count_matches_items_for_user(): void
    {
        $registry = new PackageRegistry(
            new Config(['url' => 'https://test.example']),
            new Paths(['base' => sys_get_temp_dir(), 'public' => sys_get_temp_dir(), 'storage' => sys_get_temp_dir()]),
            Mockery::mock(FilesystemFactory::class),
        );

        foreach ([9 => 2, 8 => 1, 7 => 0] as $userId => $expected) {
            $user = new User();
            $user->id = $userId;

            $this->assertSame($expected, $registry->itemsForUser($user)->count(), "itemsForUser($userId)");
            $this->assertSame($expected, $registry->countForUser($user), "countForUser($userId)");
        }
    }
}
