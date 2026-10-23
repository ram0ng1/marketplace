<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use GuzzleHttp\ClientInterface;
use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Job\NotifyProductVersionJob;
use Ramon\Marketplace\Job\ProcessUploadedZipJob;
use Ramon\Marketplace\Product;

/**
 * Importa releases do GitHub para um produto Composer: baixa o ZIP de
 * cada release, grava como DigitalVersion (reaproveitando o pipeline de
 * proteção do ZIP) e aponta a versão mais nova como o download atual. A
 * reimportação é idempotente por (product_id, github_release_id).
 *
 * github.com é destino público confiável — não passa pelo OutboundUrlGuard.
 */
class GitHubReleaseImporter
{
    protected const SUBDIR = 'digital';

    protected const API = 'https://api.github.com';

    /**
     * Hosts do GitHub para os quais é seguro emitir requisições e anexar o
     * token OAuth. Toda URL vinda do JSON de releases (asset `url`,
     * `zipball_url`, `Link: rel="next"`) é validada contra esta allowlist
     * ANTES de qualquer GET — sem isso, um host arbitrário no payload
     * exfiltraria o Bearer token (SSRF / CWE-918).
     *
     * `release-assets.githubusercontent.com` é o destino atual do redirect ao
     * baixar um asset de release pela API (`/releases/assets/{id}`); o GitHub
     * migrou dos antigos objects.githubusercontent.com / S3 para ele. Sem esse
     * host na lista, o download do .zip de repo privado morre no on_redirect.
     */
    protected const ALLOWED_HOSTS = [
        'api.github.com',
        'codeload.github.com',
        'objects.githubusercontent.com',
        'release-assets.githubusercontent.com',
        'github.com',
    ];

    /** Teto de releases importados por execução inline (anti-timeout). */
    protected const MAX_PER_RUN = 8;

    /**
     * Timeout por download de ZIP. Inline (request web) usa o menor: somado ao
     * orçamento de tempo, o pior caso de um lote fica abaixo do timeout comum
     * de PHP-FPM/nginx (60 s). Fila/CLI não tem esse limite.
     */
    protected const DOWNLOAD_TIMEOUT = 120;
    protected const DOWNLOAD_TIMEOUT_INLINE = 30;
    protected const CONNECT_TIMEOUT = 10;

    public function __construct(
        protected ClientInterface $http,
        protected FilesystemFactory $filesystem,
        protected BusDispatcher $bus,
        protected LoggerInterface $logger,
        protected SettingsRepositoryInterface $settings,
        protected GitHubTokenStore $tokenStore,
        protected TokenCipher $cipher,
    ) {}

    /** Token a usar nesta importação: o do VENDEDOR (produto de vendedor) ou o global. */
    protected ?string $tokenOverride = null;

    /** Timeout do download corrente (inline usa o menor). */
    protected int $downloadTimeout = self::DOWNLOAD_TIMEOUT;

    /**
     * `$budgetSeconds` liga o modo inline (request web): depois que o lote já
     * gastou esse tempo, não começa outro download; devolve `truncated` +
     * `cursor` (último release processado) e o caller chama de novo passando
     * `$after = cursor`. O cursor também vale para `force` (que reimporta o
     * que já existe e, sem ele, recomeçaria do início a cada lote) e evita
     * retentar no mesmo sync um release que acabou de falhar.
     *
     * @return array{imported:int, skipped:int, failed:int, truncated:bool, cursor:?string}
     */
    public function importReleases(Product $product, bool $force = false, ?int $budgetSeconds = null, ?string $after = null): array
    {
        $result = ['imported' => 0, 'skipped' => 0, 'failed' => 0, 'truncated' => false, 'cursor' => null];
        $startedAt = microtime(true);
        $inline = $budgetSeconds !== null;
        $this->downloadTimeout = $inline ? self::DOWNLOAD_TIMEOUT_INLINE : self::DOWNLOAD_TIMEOUT;
        if (! $product->isComposer() || empty($product->github_repo)) {
            return $result;
        }

        [$owner, $repo] = $this->splitRepo($product->github_repo);
        if (! $owner || ! $repo) return $result;

        // Produto de vendedor importa com o token DELE; produto do admin usa o
        // global. Vendedor sem token NÃO cai no global do admin (deputado
        // confuso) — aborta sem tocar a API.
        if (! $this->prepareToken($product)) {
            return $result;
        }

        $releases = $this->fetchReleases($owner, $repo);
        if ($releases === null) return $result;

        $disk = $this->filesystem->disk('marketplace-private');

        $notifyEnabled = (bool) $this->settings->get('marketplace.notify_version_updates', '1');
        $notifyCutoff = Carbon::now()->subHours(max(1, (int) $this->settings->get('marketplace.notify_version_window_hours', '48')));
        $notifyVersion = null;
        $notifyAt = null;
        $lastProcessed = null;
        $attempted = 0;

        foreach ($this->releasesAfter($releases, $after) as $release) {
            if (! empty($release['draft']) || ! empty($release['prerelease'])) {
                continue;
            }
            $version = ltrim((string) ($release['tag_name'] ?? ''), 'vV');
            if ($version === '') continue;
            $releaseId = self::releaseKey($release);

            $exists = DigitalVersion::query()
                ->where('product_id', $product->id)
                ->where('github_release_id', $releaseId)
                ->exists();
            if ($exists && ! $force) {
                $result['skipped']++;
                $lastProcessed = $releaseId;
                continue;
            }

            // Orçamento esgotado: para ANTES de começar outro download (o
            // release corrente fica para o próximo lote, a partir do cursor).
            if ($attempted > 0 && $this->budgetExhausted($startedAt, $budgetSeconds)) {
                $result['truncated'] = true;
                $result['cursor'] = $lastProcessed;
                break;
            }

            $downloadUrl = $this->pickZipUrl($release);
            $lastProcessed = $releaseId;
            if (! $downloadUrl) {
                $result['failed']++;
                continue;
            }
            $attempted++;

            try {
                $stored = 'gh_' . $product->id . '_' . preg_replace('/[^A-Za-z0-9._-]/', '_', $version) . '_' . bin2hex(random_bytes(6)) . '.zip';
                $relPath = self::SUBDIR . '/' . $stored;
                if (! $this->downloadTo($downloadUrl, $disk, $relPath)) {
                    $result['failed']++;
                    continue;
                }

                $size = (int) ($disk->size($relPath) ?: 0);
                $publishedAt = isset($release['published_at']) ? Carbon::parse((string) $release['published_at']) : Carbon::now();
                DigitalVersion::updateOrCreate(
                    ['product_id' => $product->id, 'version' => $version],
                    [
                        'file_path'         => $stored,
                        'original_filename' => $repo . '-' . $version . '.zip',
                        'file_size'         => $size,
                        'mime_type'         => 'application/zip',
                        'changelog'         => (string) ($release['body'] ?? '') ?: null,
                        'released_at'       => $publishedAt,
                        'source'            => 'github',
                        'github_release_id' => $releaseId,
                    ]
                );

                $digital = DigitalProduct::firstOrCreate(['product_id' => $product->id]);
                $this->bus->dispatch(new ProcessUploadedZipJob(
                    $digital->id,
                    $relPath,
                    $product->shouldEncryptPackage(),
                    $product->package_name ?: null,
                    $product->isSaas(),
                ));

                $result['imported']++;

                // Só notifica versão genuinamente nova (não reimport) e recente
                // (published_at dentro da janela): evita spam ao fazer o backfill
                // histórico de um repo. Guarda a mais recente do lote.
                if (! $exists && $publishedAt->gte($notifyCutoff) && ($notifyAt === null || $publishedAt->gt($notifyAt))) {
                    $notifyVersion = $version;
                    $notifyAt = $publishedAt;
                }

                // Teto por execução: limita downloads/processamento por chamada
                // para não estourar o tempo do request quando roda inline. O
                // caller repete a sincronização (com o cursor) enquanto
                // `truncated` for true. Em `force` fora do inline (CLI) não há
                // teto: reimporta tudo numa só passada.
                if ((! $force || $inline) && $result['imported'] >= self::MAX_PER_RUN) {
                    $result['truncated'] = true;
                    $result['cursor'] = $releaseId;
                    break;
                }
            } catch (\Throwable $e) {
                $result['failed']++;
                $this->logger->warning('[marketplace] github import failed for release: ' . $e->getMessage(), [
                    'product_id' => $product->id,
                    'version'    => $version,
                ]);
            }
        }

        // Aponta o download atual para a versão de released_at mais recente do
        // produto — robusto sob sync em lotes: importar releases ANTIGOS num
        // lote de continuação não pode rebaixar o ponteiro de versão atual.
        if ($result['imported'] > 0) {
            $latest = DigitalVersion::query()
                ->where('product_id', $product->id)
                ->whereNotNull('file_path')
                ->orderByDesc('released_at')
                ->orderByDesc('id')
                ->first();

            if ($latest) {
                $digital = DigitalProduct::firstOrCreate(['product_id' => $product->id]);
                $digital->file_path = $latest->file_path;
                $digital->original_filename = $repo . '-' . $latest->version . '.zip';
                $digital->version = $latest->version;
                $digital->version_updated_at = Carbon::now();
                $digital->mime_type = 'application/zip';
                $digital->save();
            }
        }

        // Avisa os compradores da versão nova (item que eles já compraram
        // recebeu update) — fecha o ciclo release publicada → importada → push.
        if ($notifyEnabled && $notifyVersion !== null) {
            $this->bus->dispatch(new NotifyProductVersionJob((int) $product->id, $notifyVersion));
        }

        return $result;
    }

    public function fetchReadme(Product $product): ?string
    {
        if (empty($product->github_repo)) return null;
        [$owner, $repo] = $this->splitRepo($product->github_repo);
        if (! $owner || ! $repo) return null;

        // Mesmo guard do importReleases: produto de vendedor sem token não busca
        // o README com o token do admin (antes este caminho usava sempre o
        // global, pois nunca definia tokenOverride).
        if (! $this->prepareToken($product)) {
            return null;
        }

        $response = $this->request('GET', self::API . "/repos/{$owner}/{$repo}/readme", [
            'Accept' => 'application/vnd.github.raw',
        ]);
        if (! $response || $response['status'] !== 200) return null;

        $markdown = $response['body'];
        $product->github_readme = $markdown !== '' ? $markdown : null;
        $product->github_readme_fetched_at = Carbon::now();
        $product->save();

        return $markdown;
    }

    /**
     * Chave estável do release (a mesma gravada em github_release_id e usada como cursor).
     *
     * @param array<string, mixed> $release
     */
    protected static function releaseKey(array $release): string
    {
        return (string) ($release['id'] ?? $release['tag_name'] ?? '');
    }

    /**
     * Releases depois do cursor, na ordem da API. Cursor desconhecido (release
     * apagado entre lotes) recomeça do início: os já importados viram skip.
     *
     * @param array<int, array<string, mixed>> $releases
     * @return array<int, array<string, mixed>>
     */
    protected function releasesAfter(array $releases, ?string $after): array
    {
        if ($after === null || $after === '') {
            return $releases;
        }
        foreach (array_values($releases) as $i => $release) {
            if (self::releaseKey($release) === $after) {
                return array_slice(array_values($releases), $i + 1);
            }
        }

        return $releases;
    }

    protected function budgetExhausted(float $startedAt, ?int $budgetSeconds): bool
    {
        return $budgetSeconds !== null && (microtime(true) - $startedAt) >= $budgetSeconds;
    }

    /** O token efetivo da importação corrente: vendedor (se houver) ou global. */
    protected function effectiveToken(): string
    {
        return $this->tokenOverride ?? $this->tokenStore->get();
    }

    /** Token GitHub cifrado do vendedor dono do produto, decifrado; null se admin/sem token. */
    protected function resolveSellerToken(Product $product): ?string
    {
        $seller = $product->seller;
        if ($seller === null) {
            return null;
        }
        $token = $this->cipher->decrypt((string) $seller->getAttribute('github_token'));

        return $token !== '' ? $token : null;
    }

    /**
     * Fixa o token da operação corrente e diz se ela pode prosseguir.
     *
     * Produto de vendedor (`seller_id != null`) SÓ pode ser sincronizado com o
     * token do próprio vendedor — nunca com o global do admin. O `github_repo`
     * é controlado pelo vendedor (sem checagem de posse), então emprestar o
     * token admin é um deputado confuso: o vendedor apontaria para um repo
     * privado legível pelo admin e exfiltraria releases/README por baixo da
     * credencial dele. Só produto do admin/legado (`seller_id == null`) usa o
     * token global. Espelha o guard que o import on-demand já aplica.
     */
    protected function prepareToken(Product $product): bool
    {
        $sellerToken = $this->resolveSellerToken($product);
        if ($product->seller_id !== null && $sellerToken === null) {
            $this->tokenOverride = null;

            return false;
        }

        $this->tokenOverride = $sellerToken;

        return true;
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    protected function fetchReleases(string $owner, string $repo): ?array
    {
        $url = self::API . "/repos/{$owner}/{$repo}/releases?per_page=100";
        $all = [];
        $guard = 0;

        while ($url !== null && $guard < 20) {
            $guard++;
            $response = $this->request('GET', $url, ['Accept' => 'application/vnd.github+json']);
            if (! $response) return null;
            if ($response['status'] === 403 && ($response['headers']['x-ratelimit-remaining'][0] ?? '1') === '0') {
                $this->logger->warning('[marketplace] github rate limit reached during release import.');
                return $all ?: null;
            }
            if ($response['status'] === 404) return null;
            if ($response['status'] !== 200) return $all ?: null;

            $page = json_decode($response['body'], true);
            if (! is_array($page)) break;
            foreach ($page as $rel) {
                if (is_array($rel)) $all[] = $rel;
            }

            $url = $this->nextLink($response['headers']['link'][0] ?? null);
        }

        return $all;
    }

    protected function pickZipUrl(array $release): ?string
    {
        foreach (($release['assets'] ?? []) as $asset) {
            $name = strtolower((string) ($asset['name'] ?? ''));
            // Asset .zip (ex.: o dist limpo via `git archive`). Em repo PRIVADO
            // o download precisa ser pela URL DA API do asset (`url`) com
            // Accept: application/octet-stream — o `browser_download_url` 404a
            // mesmo com token. Por isso devolvemos `url`, não `browser_download_url`.
            if (str_ends_with($name, '.zip') && ! empty($asset['url'])) {
                return (string) $asset['url'];
            }
        }
        return ! empty($release['zipball_url']) ? (string) $release['zipball_url'] : null;
    }

    protected function downloadTo(string $url, $disk, string $relPath): bool
    {
        if (! $this->isAllowedHost($url)) {
            $this->logger->warning('[marketplace] github asset download bloqueado: host fora da allowlist.', ['url' => $url]);
            return false;
        }
        // Asset da API (`/releases/assets/{id}`) exige `application/octet-stream`
        // para devolver o binário (funciona em repo privado com token); o
        // zipball/codeload usa `*/*` (octet-stream devolve 415 no zipball).
        $isAssetApi = str_contains($url, '/releases/assets/');
        $headers = [
            'User-Agent' => 'marketplace',
            'Accept'     => $isAssetApi ? 'application/octet-stream' : '*/*',
        ];
        $token = $this->effectiveToken();
        if ($token !== '') $headers['Authorization'] = 'Bearer ' . $token;

        $tmp = tempnam(sys_get_temp_dir(), 'mpgh_');
        if ($tmp === false) return false;

        try {
            $response = $this->http->request('GET', $url, [
                'headers'     => $headers,
                'http_errors' => false,
                'sink'            => $tmp,
                'connect_timeout' => self::CONNECT_TIMEOUT,
                'timeout'         => $this->downloadTimeout,
                // O host inicial passa por isAllowedHost, mas o asset/zipball do
                // GitHub redireciona (codeload -> objects). Revalidamos CADA
                // destino contra a allowlist — sem isso, um redirect para host
                // arbitrário vazaria o Bearer (SSRF via redirect, CWE-918).
                'allow_redirects' => [
                    'max'         => 5,
                    'protocols'   => ['https'],
                    'strict'      => true,
                    'referer'     => false,
                    'on_redirect' => static function ($request, $response, $uri): void {
                        $host = strtolower((string) $uri->getHost());
                        if (! in_array($host, self::ALLOWED_HOSTS, true)) {
                            throw new \RuntimeException('redirect host not allowed: ' . $host);
                        }
                    },
                ],
            ]);
            if ($response->getStatusCode() < 200 || $response->getStatusCode() >= 300) {
                return false;
            }
            $stream = fopen($tmp, 'rb');
            if ($stream === false) return false;
            $disk->put($relPath, $stream);
            if (is_resource($stream)) fclose($stream);
            return true;
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] github asset download failed: ' . $e->getMessage());
            return false;
        } finally {
            if (is_file($tmp)) @unlink($tmp);
        }
    }

    /**
     * @return array{status:int, body:string, headers:array<string, array<int,string>>}|null
     */
    protected function request(string $method, string $url, array $headers): ?array
    {
        if (! $this->isAllowedHost($url)) {
            $this->logger->warning('[marketplace] github request bloqueada: host fora da allowlist.', ['url' => $url]);
            return null;
        }
        $headers['User-Agent'] = 'marketplace';
        $token = $this->effectiveToken();
        if ($token !== '') $headers['Authorization'] = 'Bearer ' . $token;

        try {
            $response = $this->http->request($method, $url, [
                'headers'     => $headers,
                'http_errors' => false,
                'timeout'     => 30,
            ]);
            return [
                'status'  => $response->getStatusCode(),
                'body'    => (string) $response->getBody(),
                'headers' => array_change_key_case($response->getHeaders(), CASE_LOWER),
            ];
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] github request failed: ' . $e->getMessage());
            return null;
        }
    }

    protected function nextLink(?string $linkHeader): ?string
    {
        if (! $linkHeader) return null;
        foreach (explode(',', $linkHeader) as $part) {
            if (preg_match('/<([^>]+)>\s*;\s*rel="next"/', $part, $m)) {
                return $this->isAllowedHost($m[1]) ? $m[1] : null;
            }
        }
        return null;
    }

    /**
     * Verdadeiro só quando o host da URL pertence à allowlist do GitHub.
     * Usado como gate de SSRF antes de qualquer GET que carregue o token.
     */
    protected function isAllowedHost(string $url): bool
    {
        $host = strtolower((string) parse_url($url, PHP_URL_HOST));
        return $host !== '' && in_array($host, self::ALLOWED_HOSTS, true);
    }

    /**
     * @return array{0:?string, 1:?string}
     */
    protected function splitRepo(string $repo): array
    {
        $repo = trim($repo);
        $repo = preg_replace('#^https?://github\.com/#i', '', $repo);
        $repo = preg_replace('#\.git$#', '', (string) $repo);
        $parts = explode('/', trim((string) $repo, '/'));
        if (count($parts) !== 2) return [null, null];

        [$owner, $name] = $parts;
        $segment = '/^[A-Za-z0-9._-]+$/';
        if (in_array($owner, ['', '.', '..'], true) || in_array($name, ['', '.', '..'], true)) {
            return [null, null];
        }
        if (! preg_match($segment, $owner) || ! preg_match($segment, $name)) {
            return [null, null];
        }

        return [$owner, $name];
    }
}
