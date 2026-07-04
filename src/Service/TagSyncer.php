<?php

namespace Ramon\Marketplace\Service;

use Ramon\Marketplace\Product;
use Ramon\Marketplace\Tag;

/**
 * Sincroniza as tags de um produto a partir de uma string separada por vírgula
 * (o form manda "responsivo, dark mode, compatível com flarum 2"). Resolve/cria
 * cada tag por slug e faz o sync do pivot. Cap de 20 tags por produto.
 */
class TagSyncer
{
    public function syncFromString(Product $product, string $raw): void
    {
        $labels = array_filter(array_map('trim', explode(',', $raw)), fn ($l) => $l !== '');
        $ids = [];
        foreach (array_slice(array_values(array_unique($labels)), 0, 20) as $label) {
            $tag = Tag::resolve((string) $label);
            if ($tag !== null) {
                $ids[] = (int) $tag->id;
            }
        }
        $product->tags()->sync($ids);
    }
}
