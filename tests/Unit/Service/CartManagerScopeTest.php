<?php

namespace Tests\Unit\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\ServerRequest;
use Mockery;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\Cart\CartOwnershipChecker;
use Ramon\Marketplace\Service\Cart\CartScopeResolver;
use Ramon\Marketplace\Service\Cart\CartTotalsCalculator;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\ProductOwnership;
use ReflectionProperty;

/**
 * Regressão crítica do bug F1 (carrinho phantom).
 *
 * Quando o cliente é guest sem cookie `marketplace_cart`, cada chamada de
 * `scope()` antes do fix gerava `random_bytes(16)`. O controller de `add`
 * chamava `scope()` (direto) + `add()` (de novo internamente) + `totals()`
 * (de novo) — três session_keys diferentes. O insert ia para a primeira;
 * o `items()` na resposta lia da terceira; resultado: id phantom + count=0.
 *
 * O fix memoiza por request no {@see CartScopeResolver}. Estes testes
 * garantem que múltiplas chamadas com o MESMO request retornam a MESMA
 * session_key, que requests distintos geram session_keys distintas e que o
 * resolver (singleton) não segura requests já descartados.
 */
final class CartManagerScopeTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    private CartScopeResolver $resolver;

    protected function setUp(): void
    {
        parent::setUp();
        $this->resolver = new CartScopeResolver();
    }

    private function makeManager(): CartManager
    {
        $settings = Mockery::mock(SettingsRepositoryInterface::class);

        return new CartManager(
            $settings,
            Mockery::mock(ProductOwnership::class),
            $this->resolver,
            new CartOwnershipChecker(),
            new CartTotalsCalculator($settings),
        );
    }

    private function invokeScope(CartManager $manager, ServerRequest $request): array
    {
        return $this->resolver->resolve($request);
    }

    public function test_guest_request_without_cookie_returns_same_session_key_on_repeated_calls(): void
    {
        $manager = $this->makeManager();
        $request = new ServerRequest();

        $first  = $this->invokeScope($manager, $request);
        $second = $this->invokeScope($manager, $request);
        $third  = $this->invokeScope($manager, $request);

        $this->assertNull($first['user_id']);
        $this->assertNotEmpty($first['session_key']);
        $this->assertSame($first['session_key'], $second['session_key']);
        $this->assertSame($first['session_key'], $third['session_key']);
    }

    public function test_guest_request_with_cookie_reuses_cookie_value(): void
    {
        $manager = $this->makeManager();
        $request = (new ServerRequest())->withCookieParams(['marketplace_cart' => 'abc123def456']);

        $scope = $this->invokeScope($manager, $request);

        $this->assertNull($scope['user_id']);
        $this->assertSame('abc123def456', $scope['session_key']);
    }

    public function test_distinct_request_instances_get_distinct_session_keys(): void
    {
        $manager = $this->makeManager();
        $requestA = new ServerRequest();
        $requestB = new ServerRequest();

        $scopeA = $this->invokeScope($manager, $requestA);
        $scopeB = $this->invokeScope($manager, $requestB);

        $this->assertNotSame($scopeA['session_key'], $scopeB['session_key']);
    }

    public function test_public_getScopeForSave_returns_same_value_as_internal_cache(): void
    {
        $manager = $this->makeManager();
        $request = new ServerRequest();

        $viaPublic   = $manager->getScopeForSave($request);
        $viaInternal = $this->invokeScope($manager, $request);

        $this->assertSame($viaInternal['session_key'], $viaPublic['session_key']);
    }

    public function test_resolver_does_not_retain_discarded_requests(): void
    {
        $request = new ServerRequest();
        $this->resolver->resolve($request);
        $cache = (new ReflectionProperty($this->resolver, 'cache'))->getValue($this->resolver);
        $this->assertCount(1, $cache);

        unset($request);
        gc_collect_cycles();

        $this->assertCount(0, $cache, 'a entrada some junto com o request: nada de escopo antigo num object id reaproveitado');
    }
}
