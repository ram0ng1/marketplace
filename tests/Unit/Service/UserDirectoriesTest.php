<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use Illuminate\Database\Schema\Blueprint;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\ReviewDirectory;
use Ramon\Marketplace\Service\SellerDirectory;
use Tests\Support\Database;

/**
 * Os campos públicos do UserResource (`marketplaceSellerActive` e
 * `marketplaceReviewsCount`) rodam em toda página do fórum que serializa
 * usuários. Garante que cada diretório resolve o lote inteiro numa única query
 * restrita aos ids pedidos, e que a contagem soma as três fontes.
 */
final class UserDirectoriesTest extends TestCase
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
        foreach (['marketplace_reviews', 'marketplace_seller_reviews', 'marketplace_sellers'] as $t) {
            $schema->dropIfExists($t);
        }

        $schema->create('marketplace_sellers', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('user_id');
            $table->string('status');
        });
        $schema->create('marketplace_reviews', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('user_id');
            $table->integer('product_id');
            $table->boolean('approved');
        });
        $schema->create('marketplace_seller_reviews', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('author_id');
            $table->integer('seller_id');
            $table->boolean('approved');
        });

        $conn->table('marketplace_sellers')->insert([
            ['id' => 1, 'user_id' => 10, 'status' => 'active'],
            ['id' => 2, 'user_id' => 20, 'status' => 'pending'],
            ['id' => 3, 'user_id' => 30, 'status' => 'active'],
        ]);
        $conn->table('marketplace_reviews')->insert([
            ['user_id' => 10, 'product_id' => 1, 'approved' => true],
            ['user_id' => 10, 'product_id' => 2, 'approved' => true],
            ['user_id' => 10, 'product_id' => 3, 'approved' => false],
            ['user_id' => 40, 'product_id' => 1, 'approved' => true],
        ]);
        $conn->table('marketplace_seller_reviews')->insert([
            ['author_id' => 10, 'seller_id' => 3, 'approved' => true],
            ['author_id' => 20, 'seller_id' => 1, 'approved' => true],
            ['author_id' => 40, 'seller_id' => 1, 'approved' => false],
        ]);
    }

    public function test_review_counts_resolve_in_one_query_for_the_whole_batch(): void
    {
        $dir = new ReviewDirectory();
        $values = array_map(fn (int $id) => $dir->defer($id), [10, 20, 30, 50]);

        $this->conn->flushQueryLog();
        $this->conn->enableQueryLog();
        $resolved = array_map(fn ($v) => $v(), $values);
        $log = $this->conn->getQueryLog();
        $this->conn->disableQueryLog();

        $this->assertSame([4, 1, 1, 0], $resolved);
        $this->assertCount(1, $log);
        $this->assertSame([10, 20, 30, 50, 10, 20, 30, 50, 10, 20, 30, 50], array_values(array_filter(
            $log[0]['bindings'],
            fn ($b) => is_int($b) && $b >= 10,
        )));
    }

    public function test_seller_flags_resolve_in_one_query_for_the_whole_batch(): void
    {
        $dir = new SellerDirectory();
        $values = array_map(fn (int $id) => $dir->defer($id), [10, 20, 30, 40]);

        $this->conn->flushQueryLog();
        $this->conn->enableQueryLog();
        $resolved = array_map(fn ($v) => $v(), $values);
        $log = $this->conn->getQueryLog();
        $this->conn->disableQueryLog();

        $this->assertSame([true, false, true, false], $resolved);
        $this->assertCount(1, $log, json_encode($log));
    }

    public function test_ids_already_resolved_are_not_queried_again(): void
    {
        $dir = new SellerDirectory();
        $first = [$dir->defer(10), $dir->defer(20)];
        array_map(fn ($v) => $v(), $first);

        $this->conn->flushQueryLog();
        $this->conn->enableQueryLog();
        $second = [$dir->defer(10), $dir->defer(30)];
        $resolved = array_map(fn ($v) => $v(), $second);
        $log = $this->conn->getQueryLog();
        $this->conn->disableQueryLog();

        $this->assertSame([true, true], $resolved);
        $this->assertCount(1, $log);
        $this->assertSame(['active', 30], $log[0]['bindings']);
    }
}
