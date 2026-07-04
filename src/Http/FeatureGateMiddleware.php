<?php

namespace Ramon\Marketplace\Http;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

/**
 * Kill-switch por feature na camada de API. Quando o toggle da feature está
 * desligado, todo o namespace de API daquela feature responde com o 404 nativo
 * do Flarum, como se a rota não existisse. Lê a setting a cada request, então o
 * toggle do admin vale sem cache:clear. Fail-closed: cada padrão cobre o
 * namespace inteiro (público E admin) para que rotas futuras da feature já
 * nasçam barradas quando ela estiver desligada. Espelha o SellersGateMiddleware.
 */
class FeatureGateMiddleware implements MiddlewareInterface
{
    /**
     * setting => [padrões de path]. A setting default '1' (ligado): só barra
     * quando explicitamente desligada.
     *
     * @var array<string, list<string>>
     */
    private const GATES = [
        'marketplace.collections_enabled' => [
            '#/marketplace/collections(/|$)#',
            '#/marketplace/admin/collections(/|$)#',
        ],
        'marketplace.giftcards_enabled' => [
            '#/marketplace/gift-cards(/|$)#',
            '#/marketplace/admin/gift-cards(/|$)#',
        ],
    ];

    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        $path = $request->getUri()->getPath();

        foreach (self::GATES as $setting => $patterns) {
            if ((bool) $this->settings->get($setting, '1')) {
                continue;
            }
            foreach ($patterns as $pattern) {
                if (preg_match($pattern, $path)) {
                    throw new RouteNotFoundException();
                }
            }
        }

        return $handler->handle($request);
    }
}
