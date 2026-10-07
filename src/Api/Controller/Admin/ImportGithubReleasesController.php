<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Log\LoggerInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Job\SyncGithubReleasesJob;
use Ramon\Marketplace\Product;

/**
 * Importa releases + README do GitHub para um produto Composer. Roda o job
 * INLINE (dispatchSync) para que a importação termine dentro do próprio
 * request — assim a versão nova já está no banco quando a resposta volta,
 * sem depender de um worker de fila estar rodando no servidor. O
 * pós-processamento pesado de cada ZIP continua despachado pela importadora.
 *
 * Cada chamada é um lote limitado (MAX_PER_RUN releases e
 * SyncGithubReleasesJob::INLINE_BUDGET_SECONDS de download) para não estourar
 * o timeout do PHP-FPM/nginx; o frontend repete com `after = cursor` enquanto
 * a resposta vier `truncated`.
 */
class ImportGithubReleasesController extends AbstractAdminController
{
    public function __construct(
        protected BusDispatcher $bus,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::query()->find($id);
        if (! $product) throw new RouteNotFoundException();

        if (! $product->isComposer()) {
            return new JsonResponse(['error' => 'not_composer'], 422);
        }
        if (empty($product->github_repo)) {
            return new JsonResponse(['error' => 'no_repo'], 422);
        }

        $body = (array) $request->getParsedBody();
        $force = filter_var($body['force'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $after = isset($body['after']) && is_scalar($body['after']) && (string) $body['after'] !== '' ? (string) $body['after'] : null;

        try {
            $summary = $this->bus->dispatchSync(new SyncGithubReleasesJob((int) $product->id, $force, SyncGithubReleasesJob::INLINE_BUDGET_SECONDS, $after));
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] github sync failed: ' . $e->getMessage(), [
                'product_id' => (int) $product->id,
            ]);
            return new JsonResponse(['error' => 'github_sync_failed'], 500);
        }

        return new JsonResponse(['data' => [
            'synced'    => true,
            'imported'  => (int) ($summary['imported'] ?? 0),
            'truncated' => (bool) ($summary['truncated'] ?? false),
            'cursor'    => $summary['cursor'] ?? null,
        ]], 200);
    }
}
