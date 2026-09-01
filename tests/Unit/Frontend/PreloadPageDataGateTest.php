<?php

declare(strict_types=1);

namespace Tests\Unit\Frontend;

use Flarum\Settings\SettingsRepositoryInterface;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Http\FeatureGateMiddleware;
use Ramon\Marketplace\Http\SellersGateMiddleware;

/**
 * O preload do documento (PreloadPageData) roda controllers de API a partir do
 * request da PÁGINA, então não passa pelos middlewares registrados em
 * `Extend\Middleware('api')` — que casam pelo path de `/api/...`. Sem consultar
 * os kill-switches explicitamente, o preload serviria dados de uma superfície
 * que o operador desligou (multivendedor off, feature off).
 *
 * Estes testes cobrem os dois lados do contrato: os gates expõem `blocks()` com
 * os mesmos padrões que usam no `process()`, e o preload consulta esse gate
 * para TODA spec (nenhuma entrada da tabela pode escapar).
 */
#[Group('security')]
final class PreloadPageDataGateTest extends TestCase
{
    /**
     * @param array<string, string> $overrides
     */
    private function settings(array $overrides = []): SettingsRepositoryInterface
    {
        $settings = Mockery::mock(SettingsRepositoryInterface::class);
        $settings->shouldReceive('get')->andReturnUsing(
            fn ($key, $default = null) => $overrides[$key] ?? $default
        );

        return $settings;
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    private function source(): string
    {
        return (string) file_get_contents(dirname(__DIR__, 3) . '/src/Frontend/PreloadPageData.php');
    }

    public function test_sellers_gate_bloqueia_superficie_de_vendedor_quando_desligado(): void
    {
        $gate = new SellersGateMiddleware($this->settings(['marketplace.sellers_enabled' => '0']));

        foreach ([
            '/marketplace/my/store',
            '/marketplace/my/products',
            '/marketplace/my/coupons',
            '/marketplace/my/seller-stats',
            '/marketplace/my/conversations',
        ] as $path) {
            $this->assertTrue($gate->blocks($path), $path . ' deveria estar barrado');
        }

        // Superfície de comprador continua liberada com multivendedor off.
        foreach (['/marketplace/my/orders', '/marketplace/cart', '/marketplace/products'] as $path) {
            $this->assertFalse($gate->blocks($path), $path . ' não é superfície de vendedor');
        }
    }

    public function test_sellers_gate_libera_tudo_quando_ligado(): void
    {
        $gate = new SellersGateMiddleware($this->settings(['marketplace.sellers_enabled' => '1']));

        $this->assertFalse($gate->blocks('/marketplace/my/store'));
        $this->assertFalse($gate->blocks('/marketplace/my/seller-stats'));
    }

    public function test_feature_gate_bloqueia_apenas_a_feature_desligada(): void
    {
        $gate = new FeatureGateMiddleware($this->settings(['marketplace.giftcards_enabled' => '0']));

        $this->assertTrue($gate->blocks('/marketplace/gift-cards/mine'));
        $this->assertFalse($gate->blocks('/marketplace/collections'));
        $this->assertFalse($gate->blocks('/marketplace/plans'));
    }

    public function test_feature_gate_default_ligado(): void
    {
        // Sem override nenhum: settings devolve o default '1' (ligado).
        $gate = new FeatureGateMiddleware($this->settings());

        $this->assertFalse($gate->blocks('/marketplace/gift-cards/mine'));
        $this->assertFalse($gate->blocks('/marketplace/collections'));
    }

    public function test_preload_consulta_os_dois_gates(): void
    {
        $src = $this->source();

        $this->assertStringContainsString('SellersGateMiddleware::class', $src);
        $this->assertStringContainsString('FeatureGateMiddleware::class', $src);
        $this->assertStringContainsString('->blocks($apiPath)', $src);
        $this->assertStringContainsString('if ($this->gated($apiPath)) {', $src);
    }

    /**
     * Toda spec precisa carregar o path de API — é ele que o gate consulta.
     * Uma spec com 3 elementos (formato antigo) passaria batida pelo gate e
     * ainda quebraria o destructuring do loop.
     */
    public function test_toda_spec_declara_o_path_de_api(): void
    {
        $src = $this->source();

        // Uma spec sempre nasce de `chave => [C\Controller::class, ...]`; chamadas
        // avulsas de invoke() têm gate próprio e ficam fora deste filtro.
        $specLines = array_values(array_filter(
            explode("\n", $src),
            fn (string $line) => str_contains($line, '=> [C\\')
        ));

        $this->assertNotEmpty($specLines, 'nenhuma spec encontrada — o teste precisa ser atualizado');

        foreach ($specLines as $line) {
            // O 4º elemento fecha a tupla: `..., true, '/marketplace/...']`.
            $this->assertMatchesRegularExpression(
                "#, '/marketplace/[^']*'\\]#",
                $line,
                'spec sem path de API: ' . trim($line)
            );
        }
    }

    /** Falhar ao consultar o gate não pode virar "libera geral". */
    public function test_gate_indisponivel_e_fail_closed(): void
    {
        $src = $this->source();

        $this->assertMatchesRegularExpression(
            '/catch \(\\\\Throwable\)\s*\{\s*\/\/[^\n]*\n\s*return true;/',
            $src,
            'gated() precisa devolver true (não embutir) quando o gate não pode ser consultado'
        );
    }
}
