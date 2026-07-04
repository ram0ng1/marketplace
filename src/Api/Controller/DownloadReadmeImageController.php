<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use GuzzleHttp\ClientInterface;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\TicketLinkSigner;

/**
 * Proxy autenticado para imagens do README (badges de Actions, imagens em
 * repositórios privados). Só atende URLs ASSINADAS pelo próprio render do
 * README — assim um visitante não consegue usar o token para baixar
 * arquivos arbitrários do repo privado. Hosts limitados ao GitHub e a
 * serviços públicos de badge. SVG é servido com nosniff (carregado em
 * <img>, não executa script).
 */
class DownloadReadmeImageController implements RequestHandlerInterface
{
    protected const MAX_BYTES = 5 * 1024 * 1024;

    /** Hosts do GitHub que recebem o token. */
    protected const GITHUB_HOSTS = [
        'github.com', 'raw.githubusercontent.com', 'camo.githubusercontent.com',
        'user-images.githubusercontent.com', 'objects.githubusercontent.com',
        'avatars.githubusercontent.com',
    ];

    /** Serviços de badge públicos — servidos sem token. */
    protected const PUBLIC_HOSTS = ['img.shields.io', 'shields.io'];

    public function __construct(
        protected ClientInterface $http,
        protected SettingsRepositoryInterface $settings,
        protected TicketLinkSigner $signer,
        protected \Ramon\Marketplace\Service\GitHubTokenStore $tokenStore,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $params  = $request->getQueryParams();
        $id      = (int) ($params['id'] ?? 0);
        $url     = (string) ($params['u'] ?? '');
        $expires = (int) ($params['expires'] ?? 0);
        $sig     = (string) ($params['sig'] ?? '');

        $product = Product::find($id);
        if (! $product || $url === '' || $expires <= 0 || $sig === '') {
            throw new RouteNotFoundException();
        }

        if (! $this->signer->verify($url, $expires, $sig, $id)) {
            throw new RouteNotFoundException();
        }

        $host = strtolower((string) parse_url($url, PHP_URL_HOST));
        $isGithub = in_array($host, self::GITHUB_HOSTS, true);
        $isPublic = in_array($host, self::PUBLIC_HOSTS, true);
        if (! $isGithub && ! $isPublic) {
            throw new RouteNotFoundException();
        }

        $headers = ['User-Agent' => 'marketplace', 'Accept' => 'image/*,*/*'];
        $token = $this->tokenStore->get();
        if ($token !== '' && $this->tokenAppliesTo($host, $url, $product)) {
            $headers['Authorization'] = 'Bearer ' . $token;
        }

        try {
            $resp = $this->http->request('GET', $url, [
                'headers'         => $headers,
                'http_errors'     => false,
                'timeout'         => 20,
                // Defesa SSRF: segue poucos redirects e só em https (o GitHub
                // redireciona badge/asset para codeload/objects). Não há
                // injeção de URL arbitrária aqui — só URLs assinadas pelo
                // nosso render do README chegam até este ponto.
                //
                // on_redirect revalida o HOST de cada destino contra a mesma
                // allowlist (GITHUB_HOSTS/PUBLIC_HOSTS). A checagem inicial não
                // basta: um host permitido poderia redirecionar para um host
                // arbitrário e vazar o token/fazer SSRF. Se o destino sair da
                // allowlist, lançamos para abortar (capturado pelo catch abaixo).
                'allow_redirects' => [
                    'max'         => 3,
                    'protocols'   => ['https'],
                    'strict'      => true,
                    'referer'     => false,
                    'on_redirect' => static function ($request, $response, $uri): void {
                        $redirectHost = strtolower((string) $uri->getHost());
                        if (! in_array($redirectHost, self::GITHUB_HOSTS, true)
                            && ! in_array($redirectHost, self::PUBLIC_HOSTS, true)) {
                            throw new \RuntimeException('redirect host not allowed: ' . $redirectHost);
                        }
                    },
                ],
            ]);
        } catch (\Throwable) {
            throw new RouteNotFoundException();
        }

        if ($resp->getStatusCode() < 200 || $resp->getStatusCode() >= 300) {
            throw new RouteNotFoundException();
        }

        $body = (string) $resp->getBody();
        if ($body === '' || strlen($body) > self::MAX_BYTES) {
            throw new RouteNotFoundException();
        }

        $ctype = strtolower($resp->getHeaderLine('Content-Type'));
        if ($ctype === '' || ! str_starts_with($ctype, 'image/')) {
            /* GitHub badges às vezes vêm como image/svg+xml; qualquer outra
               coisa (html de erro/login) é recusada. */
            throw new RouteNotFoundException();
        }

        $stream = new Stream('php://temp', 'wb+');
        $stream->write($body);
        $stream->rewind();

        return new Response($stream, 200, [
            'Content-Type'           => $ctype,
            'Content-Length'         => (string) strlen($body),
            'Cache-Control'          => 'public, max-age=600',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; style-src 'unsafe-inline'",
        ]);
    }

    /**
     * O Bearer só é anexado quando a URL aponta para o PRÓPRIO repo declarado do
     * produto — ou seja, host `raw.githubusercontent.com`/`github.com` com o path
     * começando em `/owner/repo/`. Um vendedor controla o markdown do README e
     * poderia assinar uma imagem de OUTRO repo privado; sem esse vínculo, o token
     * (que pode ler vários repos) exfiltraria conteúdo cross-tenant. Hosts opacos
     * ou já assinados (camo/objects/user-images/avatars/shields) não precisam de
     * token e não recebem um.
     */
    protected function tokenAppliesTo(string $host, string $url, Product $product): bool
    {
        if ($host !== 'raw.githubusercontent.com' && $host !== 'github.com') {
            return false;
        }
        $repo = strtolower(trim((string) $product->getAttribute('github_repo')));
        $repo = (string) preg_replace('#^https?://github\.com/#', '', $repo);
        $repo = (string) preg_replace('#\.git$#', '', $repo);
        $repo = trim($repo, '/');
        if ($repo === '' || ! str_contains($repo, '/')) {
            return false;
        }
        $path = ltrim(strtolower((string) parse_url($url, PHP_URL_PATH)), '/');

        return str_starts_with($path, $repo . '/');
    }
}
