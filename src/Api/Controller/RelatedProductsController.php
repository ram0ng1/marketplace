<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Illuminate\Support\Arr;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Product\ProductCardPresenter;
use Ramon\Marketplace\Service\Product\ProductListingQueryBuilder;
use Ramon\Marketplace\Service\ProductOwnership;

/**
 * Produtos recomendados para a página de um produto ("Você também pode gostar").
 * Sinal primário: co-compra — produtos que aparecem nos MESMOS pedidos pagos que
 * o produto atual, ordenados por frequência ("quem comprou também comprou").
 * Preenche o restante com produtos da mesma categoria (mais recentes/bumpados).
 *
 * Sempre escopado pela visibilidade pública do ProductListingQueryBuilder (mesmo
 * escopo da loja): respeita toggles de tipo, lojas aprovadas e visibilidade —
 * nunca vaza produto privado/oculto. O produto atual é excluído.
 */
class RelatedProductsController implements RequestHandlerInterface
{
    private const LIMIT = 6;

    public function __construct(
        protected ProductListingQueryBuilder $listing,
        protected ProductOwnership $ownership,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $id    = (int) Arr::get($request->getQueryParams(), 'id', 0);
        $actor = RequestUtil::getActor($request);

        $source = Product::query()->find($id, ['id', 'category_id']);
        if ($source === null) {
            return new JsonResponse(['data' => []]);
        }

        // Builder base já com o escopo de visibilidade + toggles, sempre sem o
        // próprio produto. Closure para gerar um Builder fresco por consulta.
        $base = fn () => $this->listing->build($actor, [])->where('marketplace_products.id', '!=', $id);

        // 1) Co-compra: IDs em pedidos pagos que contêm o produto atual.
        $coIds = OrderItem::query()
            ->selectRaw('marketplace_order_items.product_id as pid, COUNT(*) as n')
            ->join('marketplace_orders as o', 'o.id', '=', 'marketplace_order_items.order_id')
            ->where('o.payment_status', 'paid')
            ->whereIn('marketplace_order_items.order_id', function ($q) use ($id) {
                $q->select('order_id')->from('marketplace_order_items')->where('product_id', $id);
            })
            ->where('marketplace_order_items.product_id', '!=', $id)
            ->groupBy('marketplace_order_items.product_id')
            ->orderByDesc('n')
            ->limit(20)
            ->pluck('pid')
            ->map(fn ($v) => (int) $v)
            ->all();

        // Carrega os co-comprados visíveis e reordena pela frequência de co-compra.
        $result = collect();
        if ($coIds !== []) {
            $found = $base()->whereIn('marketplace_products.id', $coIds)->get()->keyBy('id');
            $result = collect($coIds)
                ->map(fn ($cid) => $found->get($cid))
                ->filter()
                ->values()
                ->take(self::LIMIT);
        }

        // 2) Fallback: completa com a mesma categoria (recentes/bumpados).
        if ($result->count() < self::LIMIT && $source->category_id) {
            $exclude = $result->pluck('id')->push($id)->all();
            $cat = $base()
                ->where('category_id', $source->category_id)
                ->whereNotIn('marketplace_products.id', $exclude)
                ->orderBy('bumped_at', 'desc')
                ->limit(self::LIMIT - $result->count())
                ->get();
            $result = $result->concat($cat);
        }

        if ($result->isEmpty()) {
            return new JsonResponse(['data' => []]);
        }

        // Flag "já possui" para não recomendar o que o usuário já comprou (exceto
        // físico, que pode recomprar) — mesmo tratamento da listagem da loja.
        $owned = [];
        if (! $actor->isGuest()) {
            $owned = array_flip($this->ownership->ownedFromSet($actor, $result->pluck('id')->all()));
            foreach ($result->where('type', 'physical')->pluck('id') as $pid) {
                unset($owned[$pid]);
            }
        }

        /** @var \Illuminate\Support\Collection<int, Product> $result */
        $items = $result->map(fn (Product $p) => ProductCardPresenter::present($p, isset($owned[$p->id])))->all();

        return new JsonResponse(['data' => $items]);
    }
}
