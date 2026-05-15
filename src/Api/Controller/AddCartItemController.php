<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\CartManager;

class AddCartItemController implements RequestHandlerInterface
{
    public function __construct(
        protected CartManager $cart,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $body = (array) $request->getParsedBody();
        $productId = (int) ($body['product_id'] ?? 0);
        $bundleId  = (int) ($body['bundle_id'] ?? 0);
        $qty = max(1, (int) ($body['quantity'] ?? 1));
        // Ciclo escolhido pelo cliente (só faz sentido em produtos com
        // hasDualBilling=true). Aceitamos só os valores válidos; qualquer
        // outra coisa cai no default do produto.
        $cycle = (string) ($body['cycle'] ?? '');
        $cycle = in_array($cycle, ['monthly', 'yearly'], true) ? $cycle : null;

        try {
            if ($bundleId > 0) {
                $item = $this->cart->addBundle($request, $bundleId, $qty);
            } else {
                $item = $this->cart->add($request, $productId, $qty, $cycle);
            }
        } catch (\RuntimeException $e) {
            // Mensagens controladas pelo CartManager (out_of_stock, etc.)
            return new JsonResponse(['error' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            // Erro inesperado (DB, rede): não vaza pro cliente — só o log
            // recebe o trace. Cliente vê código genérico.
            $this->logger->warning('[marketplace] cart add failed: ' . $e->getMessage());
            return new JsonResponse(['error' => 'cart_add_failed'], 500);
        }

        $scope = $this->cart->getScopeForSave($request);
        $totals = $this->cart->totals($request);

        $response = new JsonResponse([
            'data'   => ['id' => $item->id, 'quantity' => $item->quantity],
            'totals' => $totals,
        ], 201);

        if ($scope['session_key']) {
            // HttpOnly: nega leitura do cookie por JS (mitigação contra XSS
            // de sibling extension lendo o cart-session — F-009).
            // Secure: só envia em HTTPS quando a request é HTTPS. Em dev
            // HTTP, omitimos a flag pra cookie continuar funcionando.
            $secure = $request->getUri()->getScheme() === 'https' ? '; Secure' : '';
            $response = $response->withAddedHeader(
                'Set-Cookie',
                'marketplace_cart=' . $scope['session_key']
                . '; Path=/; Max-Age=2592000; SameSite=Lax; HttpOnly' . $secure
            );
        }
        return $response;
    }
}
