<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;

/**
 * Regressões da auditoria de segurança de 04/07/2026 (2 médios + 10 baixos +
 * 1 defesa-em-profundidade). Asserts estruturais (§60.7) — não bootam o Flarum;
 * falham só se um fix for revertido.
 *
 * M-001 kill-switch completo · M-002 fail-closed no token store · L-001 bearer
 * do README preso ao repo · L-002 claim atômico de payout · L-003 release de
 * cupom em falha Stripe · L-004 dedup de webhook GitHub · L-005 revalidação de
 * redirect no importer · L-006 rate-limit/single-use atômicos · L-007 state
 * OAuth admin ligado ao ator · L-008 CSV formula injection · L-009 rate-limit
 * de gift card por conta · L-010 higiene do token de teste · I-002 cross-check
 * de valor no gift card.
 */
#[Group('security')]
final class Review2026_07_04_SecurityFixesTest extends TestCase
{
    private function src(string $rel): string
    {
        return (string) file_get_contents(dirname(__DIR__, 2) . '/src/' . $rel);
    }

    private function root(string $rel): string
    {
        return (string) file_get_contents(dirname(__DIR__, 2) . '/' . $rel);
    }

    public function test_m001_killswitch_covers_coupons_stats_export(): void
    {
        $c = $this->src('Http/SellersGateMiddleware.php');
        $this->assertStringContainsString('#/marketplace/my/coupons(/|$)#', $c);
        $this->assertStringContainsString('#/marketplace/my/seller-stats(/|$)#', $c);
        $this->assertStringContainsString('#/marketplace/my/sales-export(/|$)#', $c);
    }

    public function test_m002_token_store_fails_closed_without_aead(): void
    {
        $store = $this->src('Service/GitHubTokenStore.php');
        $this->assertStringContainsString('throw new SecureStorageUnavailableException', $store);
        $this->assertStringNotContainsString('gravado em texto plano', $store);

        $cipher = $this->src('Service/TokenCipher.php');
        $this->assertStringContainsString('throw new SecureStorageUnavailableException', $cipher);
        $this->assertStringNotContainsString('token gravado em texto plano', $cipher);
    }

    public function test_m002_oauth_callbacks_catch_secure_storage_failure(): void
    {
        $admin = $this->src('Api/Controller/GithubCallbackController.php');
        $this->assertStringContainsString('SecureStorageUnavailableException', $admin);
        $seller = $this->src('Api/Controller/SellerGithubCallbackController.php');
        $this->assertStringContainsString('SecureStorageUnavailableException', $seller);
    }

    public function test_l001_readme_bearer_bound_to_product_repo(): void
    {
        $c = $this->src('Api/Controller/DownloadReadmeImageController.php');
        $this->assertStringContainsString('tokenAppliesTo', $c);
        $this->assertStringContainsString("getAttribute('github_repo')", $c);
        $this->assertStringContainsString("str_starts_with(\$path, \$repo . '/')", $c);
    }

    public function test_l002_payout_transfer_claims_atomically(): void
    {
        $c = $this->src('Service/SellerSettlement.php');
        $this->assertStringContainsString('STATUS_PAYING', $c);
        $this->assertStringContainsString("update(['status' => MarketplacePayout::STATUS_PAYING])", $c);
        $model = $this->src('MarketplacePayout.php');
        $this->assertStringContainsString("STATUS_PAYING    = 'paying'", $model);
    }

    public function test_l003_coupon_reservation_released_on_stripe_failure(): void
    {
        $c = $this->src('Api/Controller/CreateCheckoutController.php');
        $needle = 'if ($prep->coupon) $this->coupons->releaseReservation($prep->coupon);';
        // build() + os dois catch de finalizeStripe = ao menos 3 ocorrências.
        $this->assertGreaterThanOrEqual(3, substr_count($c, $needle));
    }

    public function test_l004_github_webhook_dedupes_delivery(): void
    {
        $c = $this->src('Api/Controller/GithubWebhookController.php');
        $this->assertStringContainsString('X-GitHub-Delivery', $c);
        $this->assertStringContainsString("cache->add('mp.ghwh.' . \$delivery", $c);
    }

    public function test_l005_importer_revalidates_redirect_host(): void
    {
        $c = $this->src('Service/GitHubReleaseImporter.php');
        $downloadTo = substr($c, (int) strpos($c, 'protected function downloadTo'));
        $this->assertStringContainsString('on_redirect', $downloadTo);
        $this->assertStringContainsString('redirect host not allowed', $downloadTo);
    }

    public function test_l006_chat_rate_limit_is_atomic(): void
    {
        $c = $this->src('Api/Controller/SendMessageController.php');
        $this->assertStringContainsString('$this->cache->increment($bucket)', $c);
        $this->assertStringNotContainsString('$this->cache->put($bucket, $count + 1', $c);
    }

    public function test_l006_asset_single_use_link_is_atomic(): void
    {
        $c = $this->src('Api/Controller/DownloadAssetController.php');
        $this->assertStringContainsString('$this->cache->add($usedKey, 1, $ttl)', $c);
        $this->assertStringNotContainsString('$this->cache->put($usedKey, 1, $ttl)', $c);
    }

    public function test_l007_admin_oauth_state_bound_to_actor(): void
    {
        $auth = $this->src('Api/Controller/Admin/GithubAuthorizeController.php');
        $this->assertStringContainsString("put('mp.gh.oauth.' . \$state, (string) \$actor->id", $auth);
        $cb = $this->src('Api/Controller/GithubCallbackController.php');
        $this->assertStringContainsString('$stateOwner !== (string) $actor->id', $cb);
    }

    public function test_l008_sales_export_neutralizes_csv_formula(): void
    {
        $c = $this->src('Api/Controller/SellerSalesExportController.php');
        $this->assertStringContainsString('csvSafe', $c);
        $this->assertStringContainsString("in_array(\$value[0], ['=', '+', '-', '@'", $c);
    }

    public function test_l009_gift_card_check_rate_limit_is_account_scoped(): void
    {
        $c = $this->src('Api/Controller/CheckGiftCardController.php');
        $this->assertStringContainsString('$actor->isGuest()', $c);
        $this->assertStringContainsString('mp.gift.try.%s.%s', $c);
    }

    public function test_l010_token_file_ignored_and_scanned(): void
    {
        $gitignore = $this->root('tests/E2E/.gitignore');
        $this->assertStringContainsString('_token*', $gitignore);

        $gitleaks = $this->root('.gitleaks.toml');
        // O allowlist deixou de cobrir a pasta inteira; agora só scripts.
        $this->assertStringNotContainsString("'''tests/E2E/.*'''", $gitleaks);
        $this->assertStringContainsString('mjs|sh|php|json', $gitleaks);
    }

    public function test_i002_gift_card_activation_cross_checks_amount(): void
    {
        // Pós-refactor (2026-07-24): a ativação de gift card migrou do
        // EventProcessor para o GiftCardActivator (método activateFromSession).
        $c = $this->src('Service/Stripe/Handler/GiftCardActivator.php');
        $block = substr($c, (int) strpos($c, 'function activateFromSession'));
        $block = substr($block, 0, 2200);
        $this->assertStringContainsString('toStripeAmount((float) $card->initial_amount)', $block);
        $this->assertStringContainsString('recuso ativar', $block);
    }
}
