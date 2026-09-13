<?php

namespace Tests\Unit\Service\Product;

use Flarum\Settings\SettingsRepositoryInterface;
use Mockery;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Book\BookLinker;
use Ramon\Marketplace\Service\Product\InvalidSellerProductException;
use Ramon\Marketplace\Service\Product\SellerProductAttributeBuilder;
use Tests\Support\Database;

/**
 * Regras por campo do produto do vendedor extraídas do handler (§53): tipo por
 * allowlist, frete/estoque só em físico, gate do composer/GitHub, vínculo com
 * Book e slug. SQLite em memória (skip sem pdo_sqlite) para as consultas de
 * categoria e de slug.
 */
final class SellerProductAttributeBuilderTest extends TestCase
{
    private static bool $dbReady = false;

    public static function setUpBeforeClass(): void
    {
        $conn = Database::use('sqlite');
        if ($conn === null) {
            return;
        }
        $schema = $conn->getSchemaBuilder();
        $schema->dropIfExists('marketplace_products');
        $schema->dropIfExists('marketplace_categories');
        $schema->create('marketplace_categories', function ($t) {
            $t->increments('id');
            $t->string('name')->nullable();
            $t->string('slug')->nullable();
            $t->string('type')->nullable();
        });
        $schema->create('marketplace_products', function ($t) {
            $t->increments('id');
            $t->integer('category_id')->nullable();
            $t->integer('seller_id')->nullable();
            $t->integer('book_id')->nullable();
            $t->string('name')->nullable();
            $t->string('slug')->nullable();
            $t->decimal('price', 10, 2)->default(0);
            $t->decimal('shipping_cost', 10, 2)->default(0);
            $t->integer('stock')->default(0);
            $t->string('type')->nullable();
            $t->text('description')->nullable();
            $t->boolean('active')->default(true);
            $t->string('package_name')->nullable();
            $t->string('github_repo')->nullable();
            $t->string('visibility')->default('public');
            $t->string('billing_cycle')->nullable();
            $t->timestamp('bumped_at')->nullable();
            $t->timestamps();
        });
        $conn->table('marketplace_categories')->insert(['id' => 7, 'name' => 'Cat', 'slug' => 'cat', 'type' => 'digital']);
        self::$dbReady = true;
    }

    protected function setUp(): void
    {
        if (! self::$dbReady) {
            $this->markTestSkipped('pdo_sqlite indisponível');
        }
        Database::use('sqlite')->table('marketplace_products')->delete();
    }

    protected function tearDown(): void
    {
        Mockery::close();
    }

    /**
     * @param array<string,string> $overrides
     */
    private function builder(array $overrides = [], ?BookLinker $books = null): SellerProductAttributeBuilder
    {
        $defaults = [
            'marketplace.composer_enabled'            => '1',
            'marketplace.github_oauth_client_id'      => '',
            'marketplace.github_oauth_client_secret'  => '',
        ];
        $values = $overrides + $defaults;
        $settings = Mockery::mock(SettingsRepositoryInterface::class);
        $settings->shouldReceive('get')->andReturnUsing(fn ($k, $d = null) => $values[$k] ?? $d);

        return new SellerProductAttributeBuilder($settings, $books ?? Mockery::mock(BookLinker::class));
    }

    public function test_name_is_required_on_create_but_optional_on_edit(): void
    {
        $this->expectException(InvalidSellerProductException::class);
        $this->expectExceptionMessage('name_required');
        $this->builder()->build(['price' => 10], null);
    }

    public function test_blank_name_is_rejected_even_on_edit(): void
    {
        $existing = Product::query()->create(['name' => 'Velho', 'slug' => 'velho', 'type' => 'digital']);

        try {
            $this->builder()->build(['name' => '   '], $existing);
            $this->fail('deveria rejeitar nome em branco');
        } catch (InvalidSellerProductException $e) {
            $this->assertSame('name_required', $e->errorCode());
        }
    }

    public function test_edit_without_name_keeps_slug_untouched(): void
    {
        $existing = Product::query()->create(['name' => 'Velho', 'slug' => 'velho', 'type' => 'digital']);

        $attrs = $this->builder()->build(['price' => '12.5', 'description' => '  x  '], $existing);

        $this->assertArrayNotHasKey('slug', $attrs);
        $this->assertArrayNotHasKey('name', $attrs);
        $this->assertSame(12.5, $attrs['price']);
        $this->assertSame('x', $attrs['description']);
    }

    public function test_type_allowlist_rejects_admin_verticals(): void
    {
        foreach (['course', 'book', 'bundle', 'weird'] as $type) {
            try {
                $this->builder()->build(['name' => 'X', 'type' => $type], null);
                $this->fail("tipo {$type} deveria ser rejeitado");
            } catch (InvalidSellerProductException $e) {
                $this->assertSame('invalid_type', $e->errorCode());
            }
        }
    }

    public function test_physical_keeps_shipping_and_stock_but_type_change_zeroes_them(): void
    {
        $attrs = $this->builder()->build(['name' => 'Caneca', 'type' => 'physical', 'shipping_cost' => '-3', 'stock' => '4'], null);
        $this->assertSame(0.0, $attrs['shipping_cost']);
        $this->assertSame(4, $attrs['stock']);

        $existing = Product::query()->create(['name' => 'Caneca', 'slug' => 'caneca', 'type' => 'physical', 'stock' => 4]);
        $attrs = $this->builder()->build(['type' => 'service', 'stock' => '9'], $existing);
        $this->assertSame(0, $attrs['stock']);
        $this->assertSame(0, $attrs['shipping_cost']);
        $this->assertNull($attrs['package_name']);
        $this->assertNull($attrs['github_repo']);
        $this->assertNull($attrs['book_id']);
    }

    public function test_unknown_category_is_ignored_and_known_one_applied(): void
    {
        $attrs = $this->builder()->build(['name' => 'X', 'category_id' => 999], null);
        $this->assertArrayNotHasKey('category_id', $attrs);

        $attrs = $this->builder()->build(['name' => 'X', 'category_id' => '7'], null);
        $this->assertSame(7, $attrs['category_id']);
    }

    public function test_package_name_requires_vendor_slash_name_and_composer_gate(): void
    {
        $attrs = $this->builder()->build(['name' => 'Pkg', 'type' => 'digital', 'package_name' => 'Acme/My.Pkg'], null);
        $this->assertSame('acme/my.pkg', $attrs['package_name']);

        try {
            $this->builder()->build(['name' => 'Pkg', 'type' => 'digital', 'package_name' => 'rm -rf /'], null);
            $this->fail('package_name inválido deveria ser rejeitado');
        } catch (InvalidSellerProductException $e) {
            $this->assertSame('invalid_package_name', $e->errorCode());
        }

        $attrs = $this->builder(['marketplace.composer_enabled' => '0'])
            ->build(['name' => 'Pkg', 'type' => 'digital', 'package_name' => 'acme/pkg'], null);
        $this->assertArrayNotHasKey('package_name', $attrs, 'composer desligado ignora o campo');

        $attrs = $this->builder()->build(['name' => 'Pkg', 'type' => 'digital', 'package_name' => ''], null);
        $this->assertNull($attrs['package_name'], 'vazio limpa o campo');
    }

    public function test_github_repo_only_when_oauth_app_is_configured(): void
    {
        $attrs = $this->builder()->build(['name' => 'Pkg', 'type' => 'digital', 'github_repo' => 'acme/repo'], null);
        $this->assertArrayNotHasKey('github_repo', $attrs);

        $attrs = $this->builder([
            'marketplace.github_oauth_client_id'     => 'id',
            'marketplace.github_oauth_client_secret' => 'secret',
        ])->build(['name' => 'Pkg', 'type' => 'digital', 'github_repo' => ' acme/re po;<> '], null);
        $this->assertSame('acme/repo', $attrs['github_repo']);
    }

    public function test_book_shape_is_validated_and_linked_only_for_digital(): void
    {
        $books = Mockery::mock(BookLinker::class);
        $books->shouldReceive('sync')->once()
            ->with(null, 'Meu Livro', ['authors' => 'A'])
            ->andReturn(42);

        $attrs = $this->builder([], $books)->build(['name' => 'Meu Livro', 'type' => 'digital', 'book' => ['authors' => 'A']], null);
        $this->assertSame(42, $attrs['book_id']);

        $noCall = Mockery::mock(BookLinker::class);
        $noCall->shouldNotReceive('sync');
        $attrs = $this->builder([], $noCall)->build(['name' => 'X', 'type' => 'digital', 'book' => 'string'], null);
        $this->assertArrayNotHasKey('book_id', $attrs);
        $attrs = $this->builder([], $noCall)->build(['name' => 'X', 'type' => 'digital', 'book' => []], null);
        $this->assertArrayNotHasKey('book_id', $attrs);
    }

    public function test_slug_gets_suffix_when_taken_by_another_product(): void
    {
        Product::query()->create(['name' => 'Tema', 'slug' => 'tema', 'type' => 'digital']);

        $attrs = $this->builder()->build(['name' => 'Tema'], null);
        $this->assertMatchesRegularExpression('/^tema-[0-9a-f]{4}$/', $attrs['slug']);

        $own = Product::query()->create(['name' => 'Outro', 'slug' => 'outro', 'type' => 'digital']);
        $attrs = $this->builder()->build(['name' => 'Outro'], $own);
        $this->assertSame('outro', $attrs['slug'], 'o próprio produto não conflita consigo');
    }
}
