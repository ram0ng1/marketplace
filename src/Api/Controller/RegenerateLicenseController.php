<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Subscription;

/**
 * POST /api/marketplace/licenses/{scope}/{id}/regenerate
 *   scope ∈ {subscription, one_time}
 *
 * Gera uma nova license_key para o comprador quando o admin revogou a chave
 * anterior (ex.: vazamento) mas o plano/compra ainda é válido. O marketplace
 * rotaciona a chave, limpa o `license_revoked_at` e o `license_domain`
 * (para o domínio voltar a ser registrado no próximo check).
 *
 * Elegibilidade:
 *   - Subscription: estado em {active, trialing, past_due}
 *   - OrderItem:    order.payment_status == 'paid'
 */
class RegenerateLicenseController implements RequestHandlerInterface
{
    /** Janela mínima entre regenerações sucessivas pelo mesmo dono. */
    protected const COOLDOWN_SECONDS = 86400; // 24h

    public function __construct(
        protected CacheRepository $cache,
        protected LoggerInterface $logger,
        protected SettingsRepositoryInterface $settings,
        protected LicenseNotifier $notifier,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        // Toggle admin global: se desligado, cliente NUNCA pode regenerar
        // (mesmo com pagamento em dia). Útil pra fóruns que querem que toda
        // rotação de chave passe pelo suporte.
        if (! (bool) $this->settings->get('marketplace.allow_self_regenerate', '1')) {
            return new JsonResponse(['error' => 'regeneration_disabled'], 422);
        }

        $scope = (string) ($request->getQueryParams()['scope'] ?? '');
        $id    = (int)    ($request->getQueryParams()['id']    ?? 0);

        // Anti-abuso: cooldown por (actor, scope, id). Inclui o actor.id pra
        // que atacante com múltiplas contas comprometidas não consiga
        // rotacionar várias licenças em paralelo (F-006) — a cooldown
        // anteriormente keyed só por (scope, id) limitava o ataque a UMA
        // licença, mas não impedia escalonamento horizontal.
        $cacheKey = sprintf('mp.regen.%d.%s.%d', (int) $actor->id, $scope, $id);
        if ($this->cache->has($cacheKey)) {
            $this->logger->warning('[marketplace] regenerate blocked by cooldown', [
                'scope' => $scope, 'id' => $id, 'user_id' => $actor->id,
            ]);
            return new JsonResponse([
                'error'           => 'cooldown',
                'retry_after_sec' => self::COOLDOWN_SECONDS,
            ], 429);
        }

        $response = match ($scope) {
            'subscription' => $this->regenerateSubscription($actor, $id),
            'one_time'     => $this->regenerateOrderItem($actor, $id),
            default        => throw new RouteNotFoundException(),
        };

        // Só fixa o cooldown em sucesso (status 200). Erros 422 não consomem
        // o slot, pra cliente legítimo poder corrigir e retentar.
        if ($response->getStatusCode() === 200) {
            $this->cache->put($cacheKey, 1, self::COOLDOWN_SECONDS);
            $this->logger->info('[marketplace] license regenerated', [
                'scope' => $scope, 'id' => $id, 'user_id' => $actor->id,
            ]);
        }

        return $response;
    }

    protected function regenerateSubscription($actor, int $id): JsonResponse
    {
        $sub = Subscription::with('product')->find($id);
        if (! $sub) throw new RouteNotFoundException();
        if ($sub->user_id !== $actor->id) throw new PermissionDeniedException();

        if (! $sub->hasAccess()) {
            return new JsonResponse([
                'error'  => 'plan_inactive',
                'status' => $sub->status,
            ], 422);
        }

        // Revogação MANUAL pelo admin (vs. automática por vencimento) é
        // definitiva — cliente não pode desfazer com 1 clique. Tem que
        // entrar em contato com o suporte (que então usa "reativar").
        if ($sub->revoked_by_admin) {
            return new JsonResponse(['error' => 'admin_revoked'], 422);
        }

        // Serviço (SaaS externo) não tem license_key para regenerar.
        if ($sub->product?->type === 'service') {
            return new JsonResponse(['error' => 'service_has_no_license'], 422);
        }

        $sub->license_key        = Subscription::generateLicenseKey();
        $sub->license_revoked_at = null;
        $sub->license_domain     = null;
        $sub->last_checked_at    = null;
        $sub->save();

        // Empurra recheck pra TODOS os domínios ativados — sem isso, o stub
        // em cada cliente continua usando o payload antigo (cached) por até
        // 1h, e a chave rotacionada não é honrada (F-015). notifyRecheckAll
        // é best-effort; falha de push individual não bloqueia o response.
        try {
            $this->notifier->notifyRecheckAll($sub, 'rotated');
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] notifyRecheckAll failed after regen', [
                'sub_id' => $sub->id, 'err' => $e->getMessage(),
            ]);
        }

        return new JsonResponse(['data' => [
            'scope'       => 'subscription',
            'id'          => $sub->id,
            'license_key' => $sub->license_key,
        ]]);
    }

    protected function regenerateOrderItem($actor, int $id): JsonResponse
    {
        $item = OrderItem::with('order', 'product')->find($id);
        if (! $item) throw new RouteNotFoundException();
        if ($item->order?->user_id !== $actor->id) throw new PermissionDeniedException();

        if ($item->order?->payment_status !== 'paid') {
            return new JsonResponse([
                'error'  => 'order_not_paid',
                'status' => $item->order?->payment_status,
            ], 422);
        }

        if ($item->revoked_by_admin) {
            return new JsonResponse(['error' => 'admin_revoked'], 422);
        }

        $item->license_key        = OrderItem::generateLicenseKey();
        $item->license_revoked_at = null;
        $item->license_domain     = null;
        $item->last_checked_at    = null;
        $item->save();

        try {
            $this->notifier->notifyRecheckAll($item, 'rotated');
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] notifyRecheckAll failed after regen', [
                'item_id' => $item->id, 'err' => $e->getMessage(),
            ]);
        }

        return new JsonResponse(['data' => [
            'scope'       => 'one_time',
            'id'          => $item->id,
            'license_key' => $item->license_key,
        ]]);
    }
}
