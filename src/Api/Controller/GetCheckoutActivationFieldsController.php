<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\Product;

/**
 * GET /marketplace/checkout-activation-fields
 *
 * Retorna os fields template marcados com prompt_at_checkout=true
 * de todos os produtos no carrinho do request (rota pública).
 *
 * Resposta: { data: [ { product_id, product_name, fields: [...] } ] }
 */
class GetCheckoutActivationFieldsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        // Carrega via CartManager seria mais correto, mas o cliente já tem
        // os IDs no carrinho do client-side. Aceita lista por query (?product_ids=1,2,3)
        // pra evitar acoplar este endpoint ao CartManager.
        $idsParam = (string) ($request->getQueryParams()['product_ids'] ?? '');
        // Cap defensivo de 50 IDs — atacante mandando 100k IDs força
        // WHERE id IN (...) com cost de planning + scan grande sem retorno.
        $ids = array_slice(
            array_values(array_filter(array_map('intval', explode(',', $idsParam)))),
            0, 50
        );
        if (empty($ids)) {
            return new JsonResponse(['data' => []]);
        }

        // Filtra: só serviços PÚBLICOS com manual_activation, e só fields
        // prompt_at_checkout. Sem `visibility=public`, um cliente podia
        // enumerar produtos privados/unlisted batendo IDs sequenciais e
        // descobrir nome + labels dos activation fields (vazamento de
        // estrutura de produtos privados / IDOR — CLAUDE.md §38.10).
        $products = Product::whereIn('id', $ids)
            ->where('type', 'service')
            ->where('manual_activation', true)
            ->where('active', true)
            ->where('visibility', Product::VISIBILITY_PUBLIC)
            ->get();

        if ($products->isEmpty()) {
            return new JsonResponse(['data' => []]);
        }

        $productIds = $products->pluck('id');
        $allFields = ActivationField::whereIn('product_id', $productIds)
            ->where('prompt_at_checkout', true)
            ->orderBy('sort_order')
            ->get()
            ->groupBy('product_id');

        $data = $products->map(function ($p) use ($allFields) {
            $fields = $allFields->get($p->id, collect());
            if ($fields->isEmpty()) return null;
            return [
                'product_id'   => $p->id,
                'product_name' => $p->name,
                'fields'       => $fields->map(fn ($f) => [
                    'id'                    => $f->id,
                    'label'                 => $f->label,
                    'type'                  => $f->type,
                    'required'              => (bool) $f->required,
                    'sort_order'            => $f->sort_order,
                    'instruction_image_url' => $f->instructionImageUrl(),
                ])->values(),
            ];
        })->filter()->values();

        return new JsonResponse(['data' => $data]);
    }
}
