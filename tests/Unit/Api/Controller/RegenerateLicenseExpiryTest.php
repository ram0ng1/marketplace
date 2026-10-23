<?php

declare(strict_types=1);

namespace Tests\Unit\Api\Controller;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Database\Schema\Blueprint;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Api\Controller\RegenerateLicenseController;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseNotifier;
use ReflectionMethod;
use Tests\Support\Database;

/**
 * D1 — um item trial/one-time cujo `expires_at` já passou é auto-revogado pelo
 * cron SEM `revoked_by_admin`. A regeneração pelo comprador não pode zerar
 * `license_revoked_at` nesses itens (restauraria o acesso até a próxima passada
 * do cron). Um item válido (sem expiração) continua regenerável.
 */
#[Group('security')]
final class RegenerateLicenseExpiryTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $conn = Database::use('sqlite');
        if ($conn === null) {
            $this->markTestSkipped('SQLite connection unavailable.');
        }

        $schema = $conn->getSchemaBuilder();
        foreach (['marketplace_order_items', 'marketplace_orders'] as $t) {
            $schema->dropIfExists($t);
        }
        $schema->create('marketplace_orders', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('user_id');
            $table->string('payment_status', 20)->default('paid');
            $table->timestamps();
        });
        $schema->create('marketplace_order_items', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('order_id');
            $table->unsignedInteger('product_id')->nullable();
            $table->string('license_key')->nullable();
            $table->string('license_domain')->nullable();
            $table->boolean('revoked_by_admin')->default(false);
            $table->dateTime('license_revoked_at')->nullable();
            $table->dateTime('last_checked_at')->nullable();
            $table->dateTime('expires_at')->nullable();
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        Mockery::close();
    }

    private function makeItem(?Carbon $expiresAt, ?Carbon $revokedAt): OrderItem
    {
        $order = new Order();
        $order->user_id = 7;
        $order->payment_status = 'paid';
        $order->save();

        $item = new OrderItem();
        $item->order_id = $order->id;
        $item->license_key = 'mp_lic_antigo';
        $item->revoked_by_admin = false;
        $item->license_revoked_at = $revokedAt;
        $item->expires_at = $expiresAt;
        $item->save();

        return $item;
    }

    private function invoke(OrderItem $item): \Laminas\Diactoros\Response\JsonResponse
    {
        $controller = new RegenerateLicenseController(
            Mockery::mock(CacheRepository::class),
            new NullLogger(),
            Mockery::mock(SettingsRepositoryInterface::class),
            Mockery::mock(LicenseNotifier::class)->shouldIgnoreMissing(),
        );
        $actor = new User();
        $actor->id = 7;

        $m = new ReflectionMethod(RegenerateLicenseController::class, 'regenerateOrderItem');
        $m->setAccessible(true);

        return $m->invoke($controller, $actor, $item->id);
    }

    public function test_expired_auto_revoked_item_cannot_be_regenerated(): void
    {
        $item = $this->makeItem(Carbon::now()->subDay(), Carbon::now()->subHour());

        $response = $this->invoke($item);

        $this->assertSame(422, $response->getStatusCode());
        $this->assertStringContainsString('license_expired', (string) $response->getBody());

        $item->refresh();
        $this->assertNotNull($item->license_revoked_at, 'a revogação deve permanecer');
        $this->assertSame('mp_lic_antigo', $item->license_key, 'a chave não pode ser rotacionada');
    }

    public function test_non_expired_item_is_still_regenerable(): void
    {
        $item = $this->makeItem(Carbon::now()->addMonth(), null);

        $response = $this->invoke($item);

        $this->assertSame(200, $response->getStatusCode());
        $item->refresh();
        $this->assertNotSame('mp_lic_antigo', $item->license_key, 'a chave deve ser rotacionada');
    }
}
