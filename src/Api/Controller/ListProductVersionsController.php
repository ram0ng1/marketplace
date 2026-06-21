<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Service\RichTextRenderer;

/**
 * Histórico de releases paginado (público) para a aba Histórico. Pagina
 * de 2 em 2 para não renderizar dezenas de changelogs de uma vez — cada
 * changelog é renderizado em markdown + bbcode (formatter do Flarum).
 */
class ListProductVersionsController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
        protected RichTextRenderer $rich,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $params = $request->getQueryParams();
        $id = (int) ($params['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        $actor = RequestUtil::getActor($request);
        if (! $this->ownership->canView($actor, $product)) {
            throw new RouteNotFoundException();
        }

        $limit = min(20, max(1, (int) ($params['limit'] ?? 2)));
        $offset = max(0, (int) ($params['offset'] ?? 0));

        $base = DigitalVersion::query()->where('product_id', $product->id);
        $total = (clone $base)->count();

        $rows = $base
            ->orderByDesc('released_at')
            ->orderByDesc('id')
            ->offset($offset)
            ->limit($limit)
            ->get(['version', 'changelog', 'released_at', 'source']);

        $data = $rows->map(fn (DigitalVersion $v) => [
            'version'        => $v->version,
            'changelog_html' => $this->rich->render($v->changelog),
            'released_at'    => $v->released_at?->toIso8601String(),
            'source'         => $v->source,
        ])->values()->all();

        return new JsonResponse([
            'data'   => $data,
            'total'  => $total,
            'offset' => $offset,
            'limit'  => $limit,
        ], 200, ['Cache-Control' => 'public, max-age=15']);
    }
}
