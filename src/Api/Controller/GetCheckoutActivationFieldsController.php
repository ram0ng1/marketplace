<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\Product;

class GetCheckoutActivationFieldsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $idsParam = (string) ($request->getQueryParams()['product_ids'] ?? '');
        $ids = array_slice(
            array_values(array_filter(array_map('intval', explode(',', $idsParam)))),
            0, 50
        );
        if (empty($ids)) {
            return new JsonResponse(['data' => []]);
        }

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
