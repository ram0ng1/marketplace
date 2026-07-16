<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Illuminate\Support\Arr;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\Product\ProductCardPresenter;
use Ramon\Marketplace\Service\Product\ProductListingQueryBuilder;
use Ramon\Marketplace\Service\ProductOwnership;

/**
 * Produtos marcados como "order bump" (add-on de 1 clique no checkout), curados
 * pelo admin (Product.order_bump). Escopados pela visibilidade pública da loja
 * (mesmo escopo da listagem): respeita toggles de tipo, lojas aprovadas e
 * visibilidade. Exclui os IDs já no carrinho (?exclude=1,2,3) e os já possuídos.
 */
class OrderBumpsController implements RequestHandlerInterface
{
    private const LIMIT = 3;

    public function __construct(
        protected ProductListingQueryBuilder $listing,
        protected ProductOwnership $ownership,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor  = RequestUtil::getActor($request);
        $params = $request->getQueryParams();

        // IDs no carrinho para não sugerir o que já está lá (CSV).
        $exclude = array_values(array_filter(
            array_map(fn ($v) => (int) $v, explode(',', (string) Arr::get($params, 'exclude', ''))),
            fn ($v) => $v > 0
        ));

        $query = $this->listing->build($actor, [])
            ->where('marketplace_products.order_bump', true);

        if ($exclude !== []) {
            $query->whereNotIn('marketplace_products.id', $exclude);
        }

        // Pega um pouco além do limite para poder descartar os já possuídos.
        /** @var \Illuminate\Support\Collection<int, \Ramon\Marketplace\Product> $products */
        $products = $query->limit(self::LIMIT * 2)->get();

        // Não oferece o que o usuário já tem (exceto físico, re-comprável).
        $owned = [];
        if (! $actor->isGuest() && $products->isNotEmpty()) {
            $owned = array_flip($this->ownership->ownedFromSet($actor, $products->pluck('id')->all()));
            foreach ($products->where('type', 'physical')->pluck('id') as $pid) {
                unset($owned[$pid]);
            }
        }

        $items = $products
            ->reject(fn ($p) => isset($owned[$p->id]))
            ->take(self::LIMIT)
            ->map(fn ($p) => ProductCardPresenter::present($p, false))
            ->values()
            ->all();

        return new JsonResponse(['data' => $items]);
    }
}
