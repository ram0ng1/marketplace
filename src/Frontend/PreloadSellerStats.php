<?php

namespace Ramon\Marketplace\Frontend;

use Flarum\Frontend\Document;
use Flarum\Http\RequestUtil;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Api\Controller\SellerStatsController;

/**
 * Preload do painel de analytics do vendedor (SellerAnalytics em /my/store) no
 * payload do boot — faturamento/comissão/pedidos/top produtos pintam no 1º paint,
 * sem o spinner "carregando" antes dos números chegarem via GET /marketplace/my/seller-stats.
 *
 * Injeta em $document->payload['marketplaceSellerStats'] ⇒ app.data.marketplaceSellerStats.
 * O SellerStatsController já cacheia por bucket de 300s, então o preload e o
 * refresh async caem na MESMA entrada de cache → números idênticos, zero flash.
 *
 * Guardas (o Content roda em TODA página do fórum):
 * - Só executa no path exato /my/store.
 * - Só para usuário logado (o controller lançaria 401 p/ guest).
 * - data=null (ator sem loja) → não embute nada; o SellerAnalytics nem é montado.
 * - Best-effort: qualquer falha cai no load async (fallback), nunca quebra a página.
 */
class PreloadSellerStats
{
    public function __construct(
        protected SellerStatsController $controller,
    ) {}

    public function __invoke(Document $document, ServerRequestInterface $request): void
    {
        $path = rtrim($request->getUri()->getPath(), '/');
        if ($path !== '/my/store') {
            return;
        }

        if (RequestUtil::getActor($request)->isGuest()) {
            return;
        }

        try {
            $body = (string) $this->controller->handle($request)->getBody();
            $decoded = json_decode($body, true);
            if (is_array($decoded) && isset($decoded['data']) && is_array($decoded['data'])) {
                $document->payload['marketplaceSellerStats'] = $decoded['data'];
            }
        } catch (\Throwable $e) {
            // preload é otimização: se falhar, o front cai no load async (fallback)
        }
    }
}
