<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Service\GiftCardService;

/**
 * Emite um gift card de cortesia (admin): já ativo, com saldo, e opcionalmente
 * enviado por e-mail ao destinatário.
 */
class IssueGiftCardController extends AbstractAdminController
{
    public function __construct(protected GiftCardService $giftCards) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $body = (array) $request->getParsedBody();
        $amount = (float) ($body['amount'] ?? 0);
        $recipientEmail = isset($body['recipient_email']) ? trim((string) $body['recipient_email']) : null;
        $recipientName  = isset($body['recipient_name']) ? (string) $body['recipient_name'] : null;
        $message        = isset($body['message']) ? (string) $body['message'] : null;
        $sendEmail      = (bool) ($body['send_email'] ?? false);

        try {
            $card = $this->giftCards->issueDirect($amount, $recipientEmail, $recipientName, $message, $sendEmail);
        } catch (\DomainException $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        }

        return new JsonResponse(['data' => [
            'id'      => (int) $card->id,
            'code'    => $card->code,
            'balance' => (float) $card->balance,
            'status'  => $card->status,
        ]], 201);
    }
}
