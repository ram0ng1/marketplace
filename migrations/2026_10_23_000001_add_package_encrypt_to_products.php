<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona `package_encrypt` em marketplace_products: decide, por produto,
 * se o ZIP entregue ao comprador passa pela ofuscação/cifragem de PHP
 * ({@see Ramon\Marketplace\Service\ZipPostProcessor}) ou é servido como
 * código-fonte legível. Default `true` preserva o comportamento anterior
 * (ofuscação sempre ligada) em instalações já existentes.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'package_encrypt')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->boolean('package_encrypt')->default(true)->after('package_name');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'package_encrypt')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->dropColumn('package_encrypt');
            });
        }
    },
];
