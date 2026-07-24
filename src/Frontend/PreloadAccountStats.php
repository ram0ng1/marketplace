<?php

namespace Ramon\Marketplace\Frontend;

use Flarum\Frontend\Document;
use Flarum\Http\RequestUtil;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Api\Controller\ListMyStatsController;

/**
 * Preload dos contadores do hub "Minha conta do marketplace" (/my/marketplace)
 * no payload do boot, para os números pintarem já no 1º paint — sem o flash de
 * "-" enquanto a chamada async GET /marketplace/my/stats não volta.
 *
 * Injeta em $document->payload['marketplaceAccountStats'] ⇒ vira
 * app.data.marketplaceAccountStats no front. O componente lê isso SÍNCRONO no
 * oninit (antes do 1º render) e ainda refresca async em silêncio.
 *
 * Guardas (o Content roda em TODA página do fórum):
 * - Só executa no path exato /my/marketplace — as queries de COUNT do controller
 *   não devem rodar em toda navegação.
 * - Só para usuário logado (guest vê a tela de login; o controller lançaria 401).
 * - Best-effort: qualquer falha cai no load async (fallback), nunca quebra a página.
 */
class PreloadAccountStats
{
    public function __construct(
        protected ListMyStatsController $controller,
    ) {}

    public function __invoke(Document $document, ServerRequestInterface $request): void
    {
        $path = rtrim($request->getUri()->getPath(), '/');
        if ($path !== '/my/marketplace') {
            return;
        }

        // withParentRequest não se aplica: reusamos o próprio controller, que lê
        // o ator do request do fórum (já autenticado pelo middleware de sessão).
        if (RequestUtil::getActor($request)->isGuest()) {
            return;
        }

        try {
            $body = (string) $this->controller->handle($request)->getBody();
            $decoded = json_decode($body, true);
            if (is_array($decoded) && isset($decoded['data']) && is_array($decoded['data'])) {
                $document->payload['marketplaceAccountStats'] = $decoded['data'];
            }
        } catch (\Throwable $e) {
            // preload é otimização: se falhar, o front cai no load async (fallback)
        }
    }
}
