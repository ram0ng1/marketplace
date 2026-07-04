<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductReport;

/**
 * Registra uma denúncia de produto (DMCA / conteúdo proibido / malware / etc.)
 * feita por um usuário logado. Bloqueia duplicata pendente do mesmo denunciante
 * para o mesmo produto — evita spam. Alimenta a fila de moderação do admin.
 */
class CreateProductReportController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        if (! (bool) $this->settings->get('marketplace.reports_enabled', true)) {
            return new JsonResponse(['error' => 'reports_disabled'], 403);
        }

        $productId = (int) ($request->getQueryParams()['id'] ?? 0);
        if ($productId <= 0 || ! Product::query()->whereKey($productId)->exists()) {
            return new JsonResponse(['error' => 'product_not_found'], 404);
        }

        $body = (array) $request->getParsedBody();
        $reason = (string) ($body['reason'] ?? '');
        if (! in_array($reason, ProductReport::REASONS, true)) {
            return new JsonResponse(['error' => 'invalid_reason'], 422);
        }
        $details = isset($body['details']) ? mb_substr(trim((string) $body['details']), 0, 2000) : null;

        $existing = ProductReport::query()
            ->where('product_id', $productId)
            ->where('reporter_id', (int) $actor->id)
            ->where('status', ProductReport::STATUS_PENDING)
            ->exists();
        if ($existing) {
            return new JsonResponse(['error' => 'already_reported'], 409);
        }

        $report = new ProductReport();
        $report->product_id = $productId;
        $report->reporter_id = (int) $actor->id;
        $report->reason = $reason;
        $report->details = $details ?: null;
        $report->status = ProductReport::STATUS_PENDING;
        $report->save();

        return new JsonResponse(['data' => ['id' => (int) $report->id, 'status' => $report->status]], 201);
    }
}
