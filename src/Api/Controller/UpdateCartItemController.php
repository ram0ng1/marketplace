<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\CartManager;

class UpdateCartItemController implements RequestHandlerInterface
{
    public function __construct(protected CartManager $cart) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $body = (array) $request->getParsedBody();
        $qty = max(1, (int) ($body['quantity'] ?? 1));

        try {
            $this->cart->update($request, $id, $qty);
        } catch (\Throwable $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        }

        return new JsonResponse(['totals' => $this->cart->totals($request)]);
    }
}
