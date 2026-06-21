<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\ValidationException;
use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\Product;

class SaveActivationFieldsController extends AbstractAdminController
{
    protected const SUBDIR = 'activation';

    public function __construct(protected FilesystemFactory $filesystem) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['product_id'] ?? 0);
        if ($productId <= 0) {
            throw new ValidationException(['product_id' => 'missing or invalid product_id query parameter']);
        }
        $product = Product::find($productId);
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

        $disk = $this->filesystem->disk('marketplace-public');

        $toDelete = ActivationField::where('product_id', $productId)
            ->when(! empty($incomingIds), fn ($q) => $q->whereNotIn('id', $incomingIds))
            ->get();
        foreach ($toDelete as $f) {
            if ($f->instruction_image_path) {
                $bn = basename((string) $f->instruction_image_path);
                if ($bn !== '' && ! str_starts_with($bn, '.') && $bn === $f->instruction_image_path) {
                    $key = self::SUBDIR.'/'.$bn;
                    if ($disk->exists($key)) {
                        $disk->delete($key);
                    }
                }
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
