<?php

namespace Tests\Unit;

use Flarum\User\User;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Notification\ProductVersionBlueprint;

/**
 * "Notificar comprador de nova versão": shape do blueprint (só IDs/strings no
 * data, §19) + fiação que não pode sumir num refactor — registro da notificação
 * no extend.php, o dispatch do job no importer (só versão recente, sem spam de
 * backfill) e o registro do componente no frontend.
 */
final class Review2026_07_02_ProductVersionNotifyTest extends TestCase
{
    private function src(string $relative): string
    {
        $source = file_get_contents(__DIR__ . '/../../' . $relative);
        $this->assertNotFalse($source, "não foi possível ler $relative");

        return $source;
    }

    public function test_blueprint_shape(): void
    {
        $user = new class extends User {
            public function __construct() {}
        };

        $bp = new ProductVersionBlueprint($user, 42, 'Meu Produto', '2.1.0');

        $this->assertSame('productVersion', ProductVersionBlueprint::getType());
        $this->assertSame(User::class, ProductVersionBlueprint::getSubjectModel());
        $this->assertSame($user, $bp->getSubject());
        $this->assertSame(
            ['product_id' => 42, 'product_name' => 'Meu Produto', 'version' => '2.1.0'],
            $bp->getData(),
            'data só com IDs/strings serializáveis (§19)'
        );
    }

    public function test_notification_registered_and_triggered(): void
    {
        $extend = $this->src('extend.php');
        $this->assertStringContainsString('ProductVersionBlueprint::class', $extend, 'notificação registrada');
        $this->assertStringContainsString("->default('marketplace.notify_version_updates'", $extend, 'toggle com default');

        $importer = $this->src('src/Service/GitHubReleaseImporter.php');
        $this->assertStringContainsString('NotifyProductVersionJob', $importer, 'importer despacha o job de notificação');
        $this->assertStringContainsString('notifyCutoff', $importer, 'só notifica versão dentro da janela (sem spam de backfill)');
        $this->assertMatchesRegularExpression('/!\s*\$exists/', $importer, 'só versão genuinamente nova');
    }

    public function test_frontend_registers_component(): void
    {
        $index = $this->src('js/src/forum/index.tsx');
        $this->assertStringContainsString('app.notificationComponents.productVersion', $index, 'componente registrado');
        $this->assertStringContainsString('ProductVersionNotification', $index);
    }
}
