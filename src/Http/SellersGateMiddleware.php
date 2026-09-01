<?php

namespace Ramon\Marketplace\Http;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

/**
 * Kill-switch do multivendedor na camada de API. Quando
 * `marketplace.sellers_enabled` está desligado, toda rota relacionada a
 * vendedor (loja, produtos do vendedor, chat de suporte comprador-vendedor,
 * conector GitHub/Stripe do vendedor, vitrine/avaliações e a gestão admin de
 * vendedores/repasses) responde com o 404 nativo do Flarum, como se a rota não
 * existisse. Lê a setting a cada
 * request, então o toggle do admin vale sem cache:clear.
 */
class SellersGateMiddleware implements MiddlewareInterface
{
    /**
     * Prefixos da API que compõem a superfície do vendedor. A intenção aqui é
     * FAIL-CLOSED: cada padrão cobre o namespace INTEIRO daquela área (e não
     * uma rota específica), de modo que rotas de vendedor criadas no futuro
     * dentro desses namespaces já nasçam bloqueadas quando o multivendedor
     * estiver desligado. Ao adicionar uma NOVA rota de vendedor fora destes
     * namespaces, ela DEVE ser coberta aqui (ou barrada no controller via
     * SellerGate) — nunca confie em ela "não bater" em nenhum padrão.
     *
     * Cuidado: só a gestão de vendedor/loja é barrada. Rotas de comprador
     * (vitrine, carrinho, checkout, /my/orders, /my/downloads etc.) NÃO entram
     * aqui e continuam funcionando com o multivendedor desligado.
     */
    private const SELLER_PATTERNS = [
        // Gestão da loja e dos produtos do próprio vendedor (+ subrotas futuras).
        '#/marketplace/my/store(/|$)#',
        '#/marketplace/my/products(/|$)#',
        // Cupons, estatísticas e export de vendas do vendedor. Ficam FORA do
        // padrão `seller` abaixo (nome `my/seller-stats`/`my/sales-export`/
        // `my/coupons`) — cobrimos cada um explicitamente para o kill-switch
        // 404-ar toda a superfície de vendedor, não só parte dela.
        '#/marketplace/my/coupons(/|$)#',
        '#/marketplace/my/seller-stats(/|$)#',
        '#/marketplace/my/sales-export(/|$)#',
        // Chat de suporte comprador-vendedor: só faz sentido com multivendedor.
        '#/marketplace/my/conversations(/|$)#',
        // Conector Stripe Connect do vendedor (authorize/callback/status/... + futuras).
        '#/marketplace/connect(/|$)#',
        // Todo o namespace seller*: seller-github, sellers/..., seller-reviews/...
        // e qualquer rota "seller-*" futura.
        '#/marketplace/seller#',
        // Gestão admin de vendedores: admin/sellers, admin/seller-reviews (+ futuras admin/seller-*).
        '#/marketplace/admin/seller#',
        // Gestão admin de repasses.
        '#/marketplace/admin/payouts(/|$)#',
    ];

    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        if ($this->blocks($request->getUri()->getPath())) {
            throw new RouteNotFoundException();
        }

        return $handler->handle($request);
    }

    /**
     * O kill-switch aplicado a um path de API, sem passar pelo pipeline HTTP.
     *
     * Existe porque nem toda execução de um controller de API chega por uma
     * requisição a `/api/...`: o preload do documento (PreloadPageData) roda os
     * mesmos controllers dentro do request do fórum, cujo path é o da PÁGINA.
     * Sem consultar o gate aqui, esse caminho serviria dados de uma superfície
     * que o operador desligou. Fonte única dos padrões.
     */
    public function blocks(string $apiPath): bool
    {
        if ((bool) $this->settings->get('marketplace.sellers_enabled', '0')) {
            return false;
        }

        foreach (self::SELLER_PATTERNS as $pattern) {
            if (preg_match($pattern, $apiPath)) {
                return true;
            }
        }

        return false;
    }
}
