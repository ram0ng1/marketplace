<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\Product;

class GetActivationFieldsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['product_id'] ?? 0);

        $fields = ActivationField::where('product_id', $productId)
            ->orderBy('sort_order')
            ->get()
            ->map(fn ($f) => [
                'id'                     => $f->id,
                'product_id'             => $f->product_id,
                'label'                  => $f->label,
                'type'                   => $f->type,
                'required'               => (bool) $f->required,
                'prompt_at_checkout'     => (bool) $f->prompt_at_checkout,
                'sort_order'             => $f->sort_order,
                'instruction_image_path' => $f->instruction_image_path,
                'instruction_image_url'  => $f->instructionImageUrl(),
            ]);

        return new JsonResponse(['data' => $fields]);
    }
}
