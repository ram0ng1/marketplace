<?php

declare(strict_types=1);

namespace Tests\Unit\Api\Controller;

use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\PermissionDeniedException;
use Flarum\User\User;
use Illuminate\Database\Schema\Blueprint;
use Laminas\Diactoros\ServerRequest;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Api\Controller\SaveMyProductController;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\PriceDropNotifier;
use Ramon\Marketplace\Service\Product\SellerProductAttributeBuilder;
use Ramon\Marketplace\Service\SellerGate;
use Tests\Support\Database;

/**
 * H1 — uma loja suspensa/pendente não pode executar ações de escrita de seller.
 * O gate de `isActive()` roda logo após resolver o Seller, antes de qualquer
 * resolução de produto ou build de atributos, então um vendedor suspenso é
 * rejeitado tanto na criação quanto na edição.
 */
#[Group('security')]
final class SaveMyProductSuspendedSellerTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $conn = Database::use('sqlite');
        if ($conn === null) {
            $this->markTestSkipped('SQLite connection unavailable.');
        }

        $schema = $conn->getSchemaBuilder();
        $schema->dropIfExists('marketplace_sellers');
        $schema->create('marketplace_sellers', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('user_id');
            $table->string('store_name', 120);
            $table->string('store_slug', 140);
            $table->string('status', 20)->default('pending');
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        Mockery::close();
    }

    private function seller(int $userId, string $status): void
    {
        $seller = new Seller();
        $seller->user_id = $userId;
        $seller->store_name = 'Loja';
        $seller->store_slug = 'loja-'.$userId;
        $seller->status = $status;
        $seller->save();
    }

    private function actor(int $id): User
    {
        $actor = new User();
        $actor->id = $id;

        return $actor;
    }

    private function controller(): SaveMyProductController
    {
        $settings = Mockery::mock(SettingsRepositoryInterface::class);
        $settings->shouldReceive('get')->with('marketplace.sellers_enabled', false)->andReturn('1');

        return new SaveMyProductController(
            $settings,
            Mockery::mock(SellerGate::class),
            Mockery::mock(SellerProductAttributeBuilder::class),
            Mockery::mock(PriceDropNotifier::class),
        );
    }

    private function request(User $actor, int $productId): ServerRequest
    {
        return (new ServerRequest(method: 'POST', queryParams: ['id' => $productId]))
            ->withAttribute('actorReference', new class ($actor) {
                public function __construct(private User $actor) {}
                public function getActor(): User { return $this->actor; }
            })
            ->withParsedBody([]);
    }

    public function test_suspended_seller_cannot_create_product(): void
    {
        $this->seller(7, Seller::STATUS_SUSPENDED);

        $this->expectException(PermissionDeniedException::class);
        $this->controller()->handle($this->request($this->actor(7), 0));
    }

    public function test_pending_seller_cannot_edit_product(): void
    {
        $this->seller(8, Seller::STATUS_PENDING);

        $this->expectException(PermissionDeniedException::class);
        $this->controller()->handle($this->request($this->actor(8), 123));
    }
}
