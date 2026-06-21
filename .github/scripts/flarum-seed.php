<?php
// Popula o Flarum de teste com dados mínimos do catálogo do marketplace para
// que a home do shop (/shop), uma página de produto (/product/{id}) e o
// carrinho (/cart) não fiquem vazios. Roda dentro do diretório raiz do Flarum.
//
// Best-effort e idempotente: o workflow trata falha do seed como não-fatal,
// e cada inserção usa firstOrCreate / updateOrCreate para poder re-rodar.

declare(strict_types=1);

require __DIR__ . '/../../../site.php';

use Flarum\Foundation\InstalledSite;
use Illuminate\Support\Carbon;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\Product;

/** @var InstalledSite|null $site */
$site = $site ?? null;
$app  = ($site ?? require __DIR__ . '/../../../site.php')->bootApp();
$app->getContainer()->make(\Illuminate\Database\ConnectionInterface::class);

$now = Carbon::now();

// Categoria digital (1). slug único garante idempotência.
$category = Category::firstOrCreate(
    ['slug' => 'benchmark-digital'],
    [
        'name'       => 'Benchmark Digital',
        'parent_id'  => null,
        'type'       => 'digital',
        'sort_order' => 0,
    ]
);

// Produtos digitais publicados/visíveis. O primeiro força id = 1 para a URL
// previsível /product/1 usada pelo Lighthouse. Os demais populam a listagem.
//
// type=digital + active=true + visibility=public + sem package_name +
// unique_per_buyer=false → o ProductListingQueryBuilder os exibe na home do
// shop sob os toggles default (digital_enabled=1).
$products = [
    1 => 'Benchmark Theme Pack',
    2 => 'Benchmark Icon Set',
    3 => 'Benchmark Sound Library',
    4 => 'Benchmark Template Bundle',
    5 => 'Benchmark Wallpaper Collection',
];

foreach ($products as $id => $name) {
    $slug = 'benchmark-product-' . $id;

    // Força o id explicitamente no primeiro produto para garantir /product/1.
    $product = Product::firstOrCreate(
        ['slug' => $slug],
        [
            'id'               => $id,
            'category_id'      => $category->id,
            'name'             => $name,
            'price'            => 9.90 + $id,
            'shipping_cost'    => 0,
            'stock'            => 0,
            'type'             => 'digital',
            'image'            => null,
            'description'      => "Produto digital de teste número $id para o benchmark de performance.\n\nlorem ipsum dolor sit amet.",
            'features'         => "Recurso A\nRecurso B\nRecurso C",
            'active'           => true,
            'visibility'       => Product::VISIBILITY_PUBLIC,
            'unique_per_buyer' => false,
            'views'            => 0,
        ]
    );

    // DigitalProduct é 1:1 (product_id unique). file_path é nullable desde a
    // migração 000010, então um registro mínimo basta para a página renderizar.
    DigitalProduct::firstOrCreate(
        ['product_id' => $product->id],
        [
            'file_path'         => null,
            'original_filename' => null,
            'file_size'         => 0,
            'mime_type'         => null,
            'download_limit'    => 5,
        ]
    );
}

echo "Seed concluído.\n";
