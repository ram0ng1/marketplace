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
        // `marketplace-plans` é a rota JSON:API do PlanResource; sem o padrão
        // aqui o kill-switch de planos seria contornável por ela.
        'marketplace.plans_enabled' => [
            '#/marketplace/plans(/|$)#',
            '#/marketplace-plans(/|$)#',
            '#/marketplace/admin/plans(/|$)#',
        ],
        // Cursos: vitrine, player, vídeo da aula e o CRUD admin. `courses` casa
        // courses-store e courses/{id}; course-video e my/courses são à parte.
        'marketplace.course_enabled' => [
            '#/marketplace/courses(-store)?(/|$)#',
            '#/marketplace/course-video(/|$)#',
            '#/marketplace/my/courses(/|$)#',
            '#/marketplace/admin/courses(/|$)#',
        ],
        // Livros são só CRUD no admin (o produto em si vende pelas rotas de
        // produto). Desligar tira a área de gestão de livros.
        'marketplace.book_enabled' => [
            '#/marketplace/admin/books(/|$)#',
        ],
        // Composer = pacotes + licenças (mesmo par que o hiddenTabs esconde):
        // endpoints públicos do composer, regeneração de licença e o admin.
        'marketplace.composer_enabled' => [
            '#/marketplace/composer/#',
            '#/marketplace/licenses(/|$)#',
            '#/marketplace/admin/packages(/|$)#',
            '#/marketplace/admin/licenses(/|$)#',
        ],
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
     * O kill-switch aplicado a um path de API, sem passar pelo pipeline HTTP —
     * mesmo motivo do SellersGateMiddleware::blocks(): o preload do documento
     * executa controllers de API a partir do request da página, então precisa
     * consultar o gate explicitamente para não servir feature desligada.
     */
    public function blocks(string $apiPath): bool
    {
        foreach (self::GATES as $setting => $patterns) {
            if ((bool) $this->settings->get($setting, '1')) {
                continue;
            }
            foreach ($patterns as $pattern) {
                if (preg_match($pattern, $apiPath)) {
                    return true;
                }
            }
        }

        return false;
    }
}
