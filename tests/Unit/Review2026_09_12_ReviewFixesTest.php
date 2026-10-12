<?php

namespace Tests\Unit;

use Flarum\Settings\SettingsRepositoryInterface;
use Mockery;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Api\Controller\SaveMyProductController;
use Ramon\Marketplace\Api\Resource\CategoryResource;
use Ramon\Marketplace\Api\Resource\OrderItemResource;
use Ramon\Marketplace\Api\Resource\OrderResource;
use Ramon\Marketplace\Api\Resource\PlanResource;
use Ramon\Marketplace\Api\Resource\ProductResource;
use Ramon\Marketplace\Http\FeatureGateMiddleware;
use Ramon\Marketplace\Service\PlanAccessService;
use Ramon\Marketplace\Service\Product\ProductListingQueryBuilder;
use Ramon\Marketplace\Service\Product\TrendingScoreRefresher;
use Tests\Support\Database;

/**
 * Regressão da revisão de 12/09/2026: (1) superfície JSON:API via
 * AbstractResource para produtos/categorias/planos/pedidos; (2) acesso ao
 * container concreto isolado (ver BootSettingsIsolationTest); (3) handler de
 * produto do vendedor enxuto; (4) trending materializado em coluna, sem
 * subquery correlacionada por linha.
 */
final class Review2026_09_12_ReviewFixesTest extends TestCase
{
    private const ROOT = __DIR__ . '/../..';

    protected function tearDown(): void
    {
        Mockery::close();
    }

    private function src(string $relative): string
    {
        $source = file_get_contents(self::ROOT . '/' . $relative);
        $this->assertNotFalse($source, "não foi possível ler $relative");

        return $source;
    }

    private function settings(array $values = []): SettingsRepositoryInterface
    {
        $s = Mockery::mock(SettingsRepositoryInterface::class);
        $s->shouldReceive('get')->andReturnUsing(fn ($k, $d = null) => $values[$k] ?? $d);

        return $s;
    }

    public function test_json_api_resources_are_registered_with_unique_types(): void
    {
        $extend = $this->src('extend.php');
        $resources = [
            new ProductResource(new ProductListingQueryBuilder($this->settings())),
            new CategoryResource($this->settings()),
            new PlanResource(Mockery::mock(PlanAccessService::class)),
            new OrderResource(),
            new OrderItemResource(),
        ];

        $types = [];
        foreach ($resources as $resource) {
            $short = (new \ReflectionClass($resource))->getShortName();
            $this->assertStringContainsString("new Extend\\ApiResource(Api\\Resource\\{$short}::class)", $extend, "$short registrado no extend.php");
            $this->assertInstanceOf(\Flarum\Api\Resource\AbstractDatabaseResource::class, $resource);
            $types[] = $resource->type();
            foreach ($resource->fields() as $field) {
                $this->assertInstanceOf(\Tobyz\JsonApiServer\Schema\Field\Field::class, $field);
            }
        }

        $this->assertSame($types, array_values(array_unique($types)), 'tipos JSON:API não podem colidir');
        $this->assertSame(
            ['marketplace-products', 'marketplace-categories', 'marketplace-plans', 'marketplace-orders', 'marketplace-order-items'],
            $types
        );
    }

    public function test_resources_expose_read_only_endpoints_and_orders_require_auth(): void
    {
        $names = fn (array $endpoints) => array_map(fn ($e) => $e->name, $endpoints);

        $product = new ProductResource(new ProductListingQueryBuilder($this->settings()));
        $this->assertSame(['show', 'index'], $names($product->endpoints()));
        $this->assertSame(['price', 'name', 'createdAt', 'bumpedAt', 'trending'], array_map(fn ($s) => $s->name, $product->sorts()));

        $this->assertSame(['show', 'index'], $names((new CategoryResource($this->settings()))->endpoints()));
        $this->assertSame(['show', 'index'], $names((new PlanResource(Mockery::mock(PlanAccessService::class)))->endpoints()));
        $this->assertSame([], (new OrderItemResource())->endpoints(), 'itens só via include');

        foreach ((new OrderResource())->endpoints() as $endpoint) {
            $prop = new \ReflectionProperty($endpoint, 'authenticated');
            $this->assertTrue((bool) $prop->getValue($endpoint), "{$endpoint->name} de pedidos exige login");
            $this->assertSame('GET', $endpoint->method, 'somente leitura');
        }
    }

    public function test_plans_kill_switch_covers_the_json_api_route(): void
    {
        $gate = new FeatureGateMiddleware($this->settings(['marketplace.plans_enabled' => '0']));

        $this->assertTrue($gate->blocks('/api/marketplace-plans'));
        $this->assertTrue($gate->blocks('/api/marketplace-plans/3'));
        $this->assertTrue($gate->blocks('/api/marketplace/plans'));
        $this->assertFalse($gate->blocks('/api/marketplace-products'));

        $this->assertFalse((new FeatureGateMiddleware($this->settings()))->blocks('/api/marketplace-plans'));
    }

    public function test_save_my_product_handler_only_orchestrates(): void
    {
        $handle = new \ReflectionMethod(SaveMyProductController::class, 'handle');
        $lines = $handle->getEndLine() - $handle->getStartLine() + 1;

        $this->assertLessThanOrEqual(50, $lines, "handle() tem {$lines} linhas; regras por campo vivem em SellerProductAttributeBuilder");
        $ctor = new \ReflectionMethod(SaveMyProductController::class, '__construct');
        $this->assertContains(
            'attributes',
            array_map(fn ($p) => $p->getName(), $ctor->getParameters()),
            'o builder de atributos é injetado'
        );
    }

    public function test_trending_sort_reads_materialized_column(): void
    {
        $src = $this->src('src/Service/Product/ProductListingQueryBuilder.php');

        $this->assertStringContainsString("orderByDesc('trending_score')", $src);
        $this->assertStringNotContainsString("selectRaw('count(*)')", $src, 'sem subquery correlacionada por linha');
        $this->assertStringNotContainsString('whereColumn', $src);

        $migration = $this->src('migrations/2026_09_12_000001_add_trending_score_to_products.php');
        $this->assertStringContainsString("hasColumn('marketplace_products', 'trending_score')", $migration);
        $this->assertStringContainsString('mp_products_trending_idx', $migration);

        $extend = $this->src('extend.php');
        $this->assertStringContainsString('->command(Console\RefreshTrendingScoresCommand::class)', $extend);
        $this->assertStringContainsString('->schedule(Console\RefreshTrendingScoresCommand::class', $extend);
    }

    public function test_trending_refresher_materializes_paid_sales_in_window(): void
    {
        $conn = Database::use('sqlite');
        if ($conn === null) {
            $this->markTestSkipped('pdo_sqlite indisponível');
        }
        $this->assertTrendingRefresherOn($conn);
    }

    /**
     * Regressão do CI: com prefixo de tabela (`flarum_`) o Laravel prefixa
     * aliases (`flarum_oi`) mas não referências em selectRaw; a query só pode
     * usar colunas qualificadas pelo nome real da tabela.
     */
    public function test_trending_refresher_works_with_table_prefix(): void
    {
        if (! extension_loaded('pdo_sqlite')) {
            $this->markTestSkipped('pdo_sqlite indisponível');
        }
        $conn = new \Illuminate\Database\SQLiteConnection(new \PDO('sqlite::memory:'), '', 'flarum_');
        $this->assertTrendingRefresherOn($conn);
        $this->assertTrue($conn->getSchemaBuilder()->hasTable('marketplace_products'));
        $this->assertNotEmpty($conn->select("select name from sqlite_master where type = 'table' and name = 'flarum_marketplace_products'"), 'tabelas físicas com prefixo');
    }

    private function assertTrendingRefresherOn(\Illuminate\Database\Connection $conn): void
    {
        $schema = $conn->getSchemaBuilder();
        $schema->dropIfExists('marketplace_order_items');
        $schema->dropIfExists('marketplace_orders');
        $schema->dropIfExists('marketplace_products');
        $schema->create('marketplace_products', function ($t) {
            $t->increments('id');
            $t->string('name')->nullable();
            $t->unsignedInteger('trending_score')->default(0);
            $t->timestamps();
        });
        $schema->create('marketplace_orders', function ($t) {
            $t->increments('id');
            $t->string('payment_status')->nullable();
        });
        $schema->create('marketplace_order_items', function ($t) {
            $t->increments('id');
            $t->integer('order_id');
            $t->integer('product_id')->nullable();
            $t->timestamps();
        });

        $conn->table('marketplace_products')->insert([
            ['id' => 1, 'name' => 'A', 'trending_score' => 9],
            ['id' => 2, 'name' => 'B', 'trending_score' => 0],
            ['id' => 3, 'name' => 'C', 'trending_score' => 0],
        ]);
        $conn->table('marketplace_orders')->insert([
            ['id' => 10, 'payment_status' => 'paid'],
            ['id' => 11, 'payment_status' => 'pending'],
        ]);
        $recent = \Carbon\Carbon::now()->subDays(2)->toDateTimeString();
        $old = \Carbon\Carbon::now()->subDays(40)->toDateTimeString();
        $conn->table('marketplace_order_items')->insert([
            ['order_id' => 10, 'product_id' => 2, 'created_at' => $recent],
            ['order_id' => 10, 'product_id' => 2, 'created_at' => $recent],
            ['order_id' => 10, 'product_id' => 3, 'created_at' => $old],
            ['order_id' => 11, 'product_id' => 3, 'created_at' => $recent],
            ['order_id' => 10, 'product_id' => null, 'created_at' => $recent],
        ]);

        $changed = TrendingScoreRefresher::refreshOn($conn);

        $scores = $conn->table('marketplace_products')->orderBy('id')->pluck('trending_score', 'id')->map(fn ($v) => (int) $v)->all();
        $this->assertSame([1 => 0, 2 => 2, 3 => 0], $scores, 'A perde a pontuação antiga; B tem 2 vendas pagas recentes; C só tem venda velha/pendente');
        $this->assertSame(2, $changed, 'A zerado + B atualizado');

        $this->assertSame(0, TrendingScoreRefresher::refreshOn($conn), 'idempotente: nada muda na segunda passada');

        $conn->table('marketplace_order_items')->where('product_id', 2)->delete();
        $this->assertSame(1, TrendingScoreRefresher::refreshOn($conn));
        $this->assertSame(0, (int) $conn->table('marketplace_products')->where('id', 2)->value('trending_score'));
    }
}
