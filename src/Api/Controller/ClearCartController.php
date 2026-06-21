<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\CartManager;

class ClearCartController implements RequestHandlerInterface
{
    public function __construct(protected CartManager $cart) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $this->cart->clear($request);
        return new EmptyResponse(204);
    }
}
