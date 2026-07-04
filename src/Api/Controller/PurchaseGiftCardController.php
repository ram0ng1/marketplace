<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\GiftCardService;

/**
 * Inicia a compra de um gift card: cria o cartão `pending` e devolve a URL da
 * Stripe Session dedicada. A ativação (saldo + e-mail) acontece no webhook.
 */
class PurchaseGiftCardController implements RequestHandlerInterface
{
    public function __construct(
        protected GiftCardService $giftCards,
        protected SettingsRepositoryInterface $settings,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        if (! (bool) $this->settings->get('marketplace.giftcards_enabled', '1')) {
            throw new PermissionDeniedException();
        }

        $body = (array) $request->getParsedBody();
        $amount = (float) ($body['amount'] ?? 0);
        $recipientEmail = isset($body['recipient_email']) ? trim((string) $body['recipient_email']) : null;
        $recipientName  = isset($body['recipient_name']) ? (string) $body['recipient_name'] : null;
        $message        = isset($body['message']) ? (string) $body['message'] : null;

        try {
            $result = $this->giftCards->startPurchase($actor, $amount, $recipientEmail, $recipientName, $message);
        } catch (\DomainException $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] gift card purchase failed: ' . $e->getMessage());
            return new JsonResponse(['error' => 'purchase_failed'], 500);
        }

        return new JsonResponse(['data' => [
            'card_id'    => (int) $result['card']->id,
            'stripe_url' => $result['url'],
        ]], 201);
    }
}
