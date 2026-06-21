<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\CartManager;

class UpdateCartItemController implements RequestHandlerInterface
{
    public function __construct(
        protected CartManager $cart,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $body = (array) $request->getParsedBody();
        $qty = max(1, (int) ($body['quantity'] ?? 1));

        try {
            $this->cart->update($request, $id, $qty);
        } catch (\RuntimeException $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] cart update failed: ' . $e->getMessage());
            return new JsonResponse(['error' => 'cart_update_failed'], 500);
        }

        return new JsonResponse(['totals' => $this->cart->totals($request)]);
    }
}
