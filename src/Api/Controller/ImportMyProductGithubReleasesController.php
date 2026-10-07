<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Job\SyncGithubReleasesJob;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Versão self-serve do import de releases do GitHub: o vendedor importa as
 * releases do repositório vinculado ao SEU produto Composer. Espelha o
 * Admin\ImportGithubReleasesController (mesmo job, dispatchSync inline), mas a
 * autorização é por posse (SellerGate) em vez de admin, e exige composer+github
 * habilitados — o mesmo gate da API de salvar e da UI.
 */
class ImportMyProductGithubReleasesController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected SellerGate $gate,
        protected BusDispatcher $bus,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        if (! (bool) $this->settings->get('marketplace.composer_enabled', '1')) {
            return new JsonResponse(['error' => 'composer_disabled'], 403);
        }

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::query()->find($id);
        if ($product === null) {
            throw new RouteNotFoundException();
        }
        if (! $this->gate->ownsProduct($actor, $product)) {
            throw new PermissionDeniedException();
        }
        if (! $product->isComposer()) {
            return new JsonResponse(['error' => 'not_composer'], 422);
        }
        if (empty($product->getAttribute('github_repo'))) {
            return new JsonResponse(['error' => 'no_repo'], 422);
        }
        // O import usa o token DO VENDEDOR — exige que ele tenha conectado o
        // GitHub (não cai no token global do admin para produto de vendedor).
        if ((string) $product->seller?->getAttribute('github_token') === '') {
            return new JsonResponse(['error' => 'github_not_connected'], 422);
        }

        $body = (array) $request->getParsedBody();
        $force = filter_var($body['force'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $after = isset($body['after']) && is_scalar($body['after']) && (string) $body['after'] !== '' ? (string) $body['after'] : null;

        try {
            $summary = $this->bus->dispatchSync(new SyncGithubReleasesJob((int) $product->id, $force, SyncGithubReleasesJob::INLINE_BUDGET_SECONDS, $after));
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] seller github sync failed: '.$e->getMessage(), [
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
