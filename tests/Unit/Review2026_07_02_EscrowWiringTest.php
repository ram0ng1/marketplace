<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Regressão de fiação do escrow do repasse (proteção sem boot do Flarum). A
 * cobertura comportamental (hold, release após a janela, cancelamento no
 * reembolso) vive em tests/integration/Review2026_07_02_EscrowTest.php, que
 * boota SQLite; este teste garante que os pontos de fiação não sumam num
 * refactor: o gate de escrow no settle, o comando agendado, o cancelamento no
 * refund e o status/coluna novos.
 */
final class Review2026_07_02_EscrowWiringTest extends TestCase
{
    private function src(string $relative): string
    {
        $path = __DIR__ . '/../../' . $relative;
        // nosemgrep: flarum-v2-server-side-fetch -- $path é um arquivo de source local por path relativo fixo, nunca URL/input.
        $source = file_get_contents($path);
        $this->assertNotFalse($source, "não foi possível ler $relative");

        return $source;
    }

    public function test_settlement_holds_payout_behind_release_at(): void
    {
        $src = $this->src('src/Service/SellerSettlement.php');

        $this->assertStringContainsString('function escrowReleaseAt', $src, 'o cálculo de release_at deve existir');
        $this->assertStringContainsString('marketplace.payout_escrow_enabled', $src, 'o gate lê o toggle de escrow');
        $this->assertStringContainsString('$payout->release_at', $src, 'o payout grava release_at');
        $this->assertMatchesRegularExpression('/->isFuture\(\)/', $src, 'o hold decide por release_at no futuro');
        $this->assertStringContainsString('function releaseHeldPayout', $src, 'a liberação por vencimento deve existir');
        $this->assertStringContainsString('function cancelHeldForOrder', $src, 'o cancelamento de held no refund deve existir');
        $this->assertStringContainsString('function hasBlockingRefund', $src, 'a checagem de reembolso em aberto deve existir');
    }

    public function test_payout_model_has_cancelled_status_and_release_at(): void
    {
        $src = $this->src('src/MarketplacePayout.php');

        $this->assertStringContainsString("STATUS_CANCELLED = 'cancelled'", $src);
        $this->assertMatchesRegularExpression("/'release_at'\s*=>\s*'datetime'/", $src, 'release_at é cast datetime');
        $this->assertStringContainsString("'release_at'", $src, 'release_at é fillable');
    }

    public function test_release_command_registered_and_scheduled(): void
    {
        $command = $this->src('src/Console/ReleaseHeldPayoutsCommand.php');
        $this->assertStringContainsString('marketplace:release-held-payouts', $command);
        $this->assertStringContainsString('releaseHeldPayout', $command, 'o comando delega ao serviço idempotente');

        $extend = $this->src('extend.php');
        $this->assertStringContainsString('ReleaseHeldPayoutsCommand::class', $extend, 'o comando é registrado e agendado');
        $this->assertStringContainsString("->default('marketplace.payout_escrow_enabled'", $extend, 'o setting tem default');
    }

    public function test_refund_cancels_held_payout(): void
    {
        $src = $this->src('src/Api/Controller/Admin/DecideRefundRequestController.php');
        $this->assertStringContainsString('cancelHeldForOrder', $src, 'o refund aprovado cancela repasses retidos');
    }
}
