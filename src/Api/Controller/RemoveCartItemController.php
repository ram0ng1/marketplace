<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\CartManager;

class RemoveCartItemController implements RequestHandlerInterface
{
    public function __construct(
        protected CartManager $cart,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        try {
            $this->cart->remove($request, $id);
        } catch (\RuntimeException $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] cart remove failed: ' . $e->getMessage());
            return new JsonResponse(['error' => 'cart_remove_failed'], 500);
        }
        return new JsonResponse(['totals' => $this->cart->totals($request)]);
    }
}
