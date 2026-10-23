<?php

declare(strict_types=1);

namespace Tests\Unit\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\User\Guest;
use Flarum\User\User;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\ServerRequest;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Api\Controller\SellerGithubCallbackController;
use Ramon\Marketplace\Service\GitHubOAuth;
use Ramon\Marketplace\Service\TokenCipher;

/**
 * C1 — o callback do OAuth GitHub do vendedor precisa confrontar o `state→userId`
 * com o actor da sessão. Sem isso, B inicia o fluxo (state de B) e completa com o
 * `code` da vítima A, gravando o token `repo` de A na linha de B. Os casos de
 * rejeição (guest, actor divergente) têm que curto-circuitar ANTES de trocar o
 * code — nunca chamar `exchangeCode`, nunca tocar a linha do vendedor.
 */
#[Group('security')]
final class SellerGithubCallbackActorBindTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
    }

    private function request(int $stateUserId, ?int $actorId): ServerRequestInterface
    {
        if ($actorId === null) {
            $actor = new Guest();
        } else {
            $actor = new User();
            $actor->id = $actorId;
        }

        $reference = new class ($actor) {
            public function __construct(private User $actor) {}
            public function getActor(): User { return $this->actor; }
        };

        return (new ServerRequest(
            serverParams: [],
            uploadedFiles: [],
            uri: null,
            method: 'GET',
            body: 'php://input',
            headers: [],
            cookieParams: [],
            queryParams: ['code' => 'code_da_vitima', 'state' => 'st_'.$stateUserId],
        ))->withAttribute('actorReference', $reference);
    }

    private function controller(CacheRepository $cache, GitHubOAuth $oauth): SellerGithubCallbackController
    {
        $config = new Config(['url' => 'https://loja.example.com']);

        return new SellerGithubCallbackController($oauth, $cache, $config, Mockery::mock(TokenCipher::class));
    }

    private function assertRejected(ServerRequestInterface $request, GitHubOAuth $oauth): void
    {
        $cache = Mockery::mock(CacheRepository::class);
        $cache->shouldReceive('get')->andReturn('42');
        $cache->shouldReceive('forget')->once();

        $response = $this->controller($cache, $oauth)->handle($request);

        $this->assertSame(302, $response->getStatusCode());
        $this->assertStringContainsString('github=error', $response->getHeaderLine('Location'));
    }

    public function test_actor_mismatch_is_rejected_before_code_exchange(): void
    {
        // state pertence ao user 42; actor logado é o 7 (atacante) -> rejeita.
        $oauth = Mockery::mock(GitHubOAuth::class);
        $oauth->shouldNotReceive('exchangeCode');

        $this->assertRejected($this->request(42, 7), $oauth);
    }

    public function test_guest_actor_is_rejected_before_code_exchange(): void
    {
        $oauth = Mockery::mock(GitHubOAuth::class);
        $oauth->shouldNotReceive('exchangeCode');

        $this->assertRejected($this->request(42, null), $oauth);
    }
}
