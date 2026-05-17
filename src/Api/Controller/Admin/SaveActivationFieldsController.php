<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\Product;

class SaveActivationFieldsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['product_id'] ?? 0);
        $product   = Product::find($productId);
        if (! $product) throw new RouteNotFoundException();

        $body   = (array) $request->getParsedBody();
        $fields = (array) ($body['fields'] ?? []);

        $incomingIds = [];

        foreach ($fields as $i => $f) {
            $id    = isset($f['id']) ? (int) $f['id'] : null;
            $label = trim((string) ($f['label'] ?? ''));
            if (! $label) continue;

            $record = $id ? ActivationField::find($id) : null;
            if (! $record || $record->product_id !== $productId) {
                $record = new ActivationField(['product_id' => $productId]);
            }

            $record->label              = $label;
            $record->type               = in_array($f['type'] ?? 'text', ['text', 'textarea']) ? $f['type'] : 'text';
            $record->required           = filter_var($f['required'] ?? false, FILTER_VALIDATE_BOOLEAN);
            $record->prompt_at_checkout = filter_var($f['prompt_at_checkout'] ?? false, FILTER_VALIDATE_BOOLEAN);
            $record->sort_order         = (int) ($f['sort_order'] ?? $i);
            $record->save();

            $incomingIds[] = $record->id;
        }

        $toDelete = ActivationField::where('product_id', $productId)
            ->when(! empty($incomingIds), fn ($q) => $q->whereNotIn('id', $incomingIds))
            ->get();
        foreach ($toDelete as $f) {
            if ($f->instruction_image_path) {
                $abs = public_path('assets/marketplace/activation/' . basename($f->instruction_image_path));
                if (is_file($abs)) @unlink($abs);
            }
            $f->delete();
        }

        $saved = ActivationField::where('product_id', $productId)
            ->orderBy('sort_order')
            ->get()
            ->map(fn ($f) => [
                'id'                     => $f->id,
                'label'                  => $f->label,
                'type'                   => $f->type,
                'required'               => (bool) $f->required,
                'prompt_at_checkout'     => (bool) $f->prompt_at_checkout,
                'sort_order'             => $f->sort_order,
                'instruction_image_path' => $f->instruction_image_path,
                'instruction_image_url'  => $f->instructionImageUrl(),
            ]);

        return new JsonResponse(['data' => $saved]);
    }
}
