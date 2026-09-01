<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Collection;
use Ramon\Marketplace\Product;

/**
 * Cria (POST) ou edita (PATCH /{id}) uma coleção curada. `product_ids` (array,
 * ordenado) sincroniza o pivot com a posição de cada produto. Admin-only.
 */
class SaveCollectionController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $body = (array) $request->getParsedBody();
        $name = trim((string) ($body['name'] ?? ''));

        $collection = $id > 0 ? Collection::query()->find($id) : new Collection();
        if ($collection === null) {
            throw new RouteNotFoundException();
        }
        if ($id <= 0 && $name === '') {
            return new JsonResponse(['error' => 'name_required'], 422);
        }
        if ($name !== '') {
            $collection->name = mb_substr($name, 0, 120);
        }
        if (array_key_exists('description', $body)) {
            $collection->description = trim((string) $body['description']) ?: null;
        }
        if (array_key_exists('active', $body)) {
            $collection->active = filter_var($body['active'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('position', $body)) {
            $collection->position = (int) $body['position'];
        }

        // Slug só na criação (ou se ainda vazio) — mantém a URL estável no rename.
        if (empty($collection->slug)) {
            $base = Str::slug((string) $collection->name) ?: 'colecao';
            $slug = $base;
            while (Collection::query()->where('slug', $slug)->exists()) {
                $slug = $base . '-' . substr(bin2hex(random_bytes(2)), 0, 4);
            }
            $collection->slug = $slug;
        }
        $collection->save();

        if (array_key_exists('product_ids', $body) && is_array($body['product_ids'])) {
            $requested = [];
            foreach (array_slice($body['product_ids'], 0, 200) as $pidRaw) {
                $pid = (int) $pidRaw;
                if ($pid > 0 && ! in_array($pid, $requested, true)) {
                    $requested[] = $pid;
                }
            }

            // Uma query para checar os até 200 ids de uma vez (era um
            // `exists()` por id — 200 round-trips no salvamento da coleção).
            $existing = $requested
                ? Product::query()->whereIn('id', $requested)->pluck('id')->map(fn ($v) => (int) $v)->all()
                : [];

            $sync = [];
            $pos = 0;
            foreach ($requested as $pid) {
                if (in_array($pid, $existing, true)) {
                    $sync[$pid] = ['position' => $pos++];
                }
            }
            $collection->products()->sync($sync);
        }

        return new JsonResponse(['data' => ['id' => (int) $collection->id, 'slug' => $collection->slug]], $id > 0 ? 200 : 201);
    }
}
