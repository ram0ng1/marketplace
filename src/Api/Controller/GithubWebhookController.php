<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Job\SyncGithubReleasesJob;
use Ramon\Marketplace\Product;

/**
 * Webhook do GitHub: dispara a importação de releases assim que uma release é
 * publicada, sem esperar o agendador. A assinatura HMAC-SHA256 é validada contra
 * o segredo PRÓPRIO de cada produto composer do repositório (secret separado por
 * repo) — com fallback para o segredo global, para instalações que ainda usam
 * um só. Rota isenta de CSRF; a autenticação é o HMAC.
 *
 * Responde rápido (§56): valida + despacha o SyncGithubReleasesJob (idempotente).
 */
class GithubWebhookController implements RequestHandlerInterface
{
    /** Janela de dedup por delivery-id (segundos). */
    protected const DELIVERY_TTL = 3600;

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected LoggerInterface $logger,
        protected BusDispatcher $bus,
        protected CacheRepository $cache,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $body = $request->getBody();
        $body->rewind();
        $raw = (string) $body;

        $event = $request->getHeaderLine('X-GitHub-Event');
        if ($event !== 'ping' && $event !== 'release') {
            return new JsonResponse(['ok' => true, 'ignored_event' => $event]);
        }

        $payload = json_decode($raw, true);
        if (! is_array($payload)) {
            return new JsonResponse(['error' => 'bad_payload'], 400);
        }

        $repo = trim((string) ($payload['repository']['full_name'] ?? ''));
        if ($repo === '') {
            return new JsonResponse(['error' => 'no_repo'], 400);
        }

        // Gate barato ANTES de tocar o DB: a rota é isenta de CSRF e não
        // autenticada, então um POST anônimo com um `github_repo` qualquer não
        // pode disparar a query em `marketplace_products` repetidamente. Uma
        // assinatura ausente ou fora do formato `sha256=<64 hex>` nunca poderia
        // ser válida (hash_equals a rejeitaria), então recusamos aqui sem SELECT.
        // A verificação HMAC de fato (constant-time) continua em verify().
        $received = $request->getHeaderLine('X-Hub-Signature-256');
        if (! preg_match('/^sha256=[0-9a-f]{64}$/i', $received)) {
            $this->logger->warning('[marketplace] github webhook: assinatura ausente/malformada', ['repo' => $repo]);
            return new JsonResponse(['error' => 'invalid_signature'], 401);
        }

        // Produtos composer com este repo (github_repo é indexado → lookup barato;
        // collation do MySQL casa case-insensitive).
        /** @var list<Product> $products */
        $products = Product::query()
            ->where('github_repo', $repo)
            ->get()
            ->filter(fn (Product $p) => $p->isComposer())
            ->all();

        [$valid, $matchedIds] = $this->verify($raw, $received, $products);
        if (! $valid) {
            $this->logger->warning('[marketplace] github webhook: assinatura inválida', ['repo' => $repo]);
            return new JsonResponse(['error' => 'invalid_signature'], 401);
        }

        if ($event === 'ping') {
            return new JsonResponse(['ok' => true, 'pong' => true]);
        }

        $action = (string) ($payload['action'] ?? '');
        if (! in_array($action, ['published', 'released'], true)) {
            return new JsonResponse(['ok' => true, 'ignored_action' => $action]);
        }

        // Dedup por delivery-id: um replay de uma entrega assinada válida re-dispara
        // o SyncGithubReleasesJob (chamadas paginadas + downloads de ZIP). A
        // importação é idempotente por (product_id, release_id), então isso é só
        // amplificação de recurso — mas atômico via `add` (SETNX) fecha a janela.
        $delivery = trim($request->getHeaderLine('X-GitHub-Delivery'));
        if ($delivery !== '' && ! $this->cache->add('mp.ghwh.' . $delivery, 1, self::DELIVERY_TTL)) {
            return new JsonResponse(['ok' => true, 'duplicate' => true]);
        }

        $dispatched = 0;
        foreach ($matchedIds as $id) {
            try {
                $this->bus->dispatch(new SyncGithubReleasesJob($id));
                $dispatched++;
            } catch (\Throwable $e) {
                $this->logger->error('[marketplace] github webhook: falha ao despachar sync: ' . $e->getMessage(), [
                    'product_id' => $id,
                    'repo'       => $repo,
                ]);
            }
        }

        $this->logger->info('[marketplace] github webhook: release', [
            'repo'     => $repo,
            'action'   => $action,
            'products' => $dispatched,
        ]);

        return new JsonResponse(['ok' => true, 'repo' => $repo, 'products' => $dispatched]);
    }

    /**
     * Valida a assinatura contra o segredo global (→ todos os produtos do repo) ou
     * o segredo de cada produto (→ só os que casam). Constant-time via hash_equals.
     *
     * @param  list<Product> $products
     * @return array{0: bool, 1: list<int>}
     */
    protected function verify(string $raw, string $received, array $products): array
    {
        if ($received === '') {
            return [false, []];
        }

        $global = (string) $this->settings->get('marketplace.github_webhook_secret', '');
        if ($global !== '' && hash_equals('sha256=' . hash_hmac('sha256', $raw, $global), $received)) {
            $ids = [];
            foreach ($products as $p) {
                $ids[] = (int) $p->getAttribute('id');
            }
            return [true, $ids];
        }

        $ids = [];
        foreach ($products as $p) {
            $secret = (string) $p->getAttribute('github_webhook_secret');
            if ($secret !== '' && hash_equals('sha256=' . hash_hmac('sha256', $raw, $secret), $received)) {
                $ids[] = (int) $p->getAttribute('id');
            }
        }

        return [count($ids) > 0, $ids];
    }
}
