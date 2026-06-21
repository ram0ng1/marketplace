<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona manual_activation em marketplace_products e cria as tabelas
 * marketplace_activation_fields, marketplace_order_activations e marketplace_activation_values
 * com foreign keys encadeadas. Forma raw Builder usada por §26 — a migração
 * cria tabela + altera tabelas correlatas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products')
            && ! $schema->hasColumn('marketplace_products', 'manual_activation')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->boolean('manual_activation')->default(false)->after('is_saas');
            });
        }

        if (! $schema->hasTable('marketplace_activation_fields')) {
            $schema->create('marketplace_activation_fields', function (Blueprint $table) {
                $table->id();
                $table->unsignedInteger('product_id');
                $table->string('label', 200);
                $table->string('type', 20)->default('text');
                $table->boolean('allow_image')->default(false);
                $table->boolean('required')->default(false);
                $table->unsignedSmallInteger('sort_order')->default(0);
                $table->timestamps();

                $table->foreign('product_id')
                    ->references('id')
                    ->on('marketplace_products')
                    ->onDelete('cascade');
            });
        }

        if (! $schema->hasTable('marketplace_order_activations')) {
            $schema->create('marketplace_order_activations', function (Blueprint $table) {
                $table->id();
                $table->unsignedInteger('order_id');
                $table->text('admin_notes')->nullable();
                $table->string('status', 20)->default('pending');
                $table->unsignedBigInteger('activated_by')->nullable();
                $table->timestamp('activated_at')->nullable();
                $table->timestamps();

                $table->unique('order_id');
                $table->foreign('order_id')
                    ->references('id')
                    ->on('marketplace_orders')
                    ->onDelete('cascade');
            });
        }

        if (! $schema->hasTable('marketplace_activation_values')) {
            $schema->create('marketplace_activation_values', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('activation_id');
                $table->unsignedBigInteger('field_id')->nullable();
                $table->string('label', 200);
                $table->text('value')->nullable();
                $table->string('image_path', 500)->nullable();
                $table->unsignedSmallInteger('sort_order')->default(0);

                $table->foreign('activation_id')
                    ->references('id')
                    ->on('marketplace_order_activations')
                    ->onDelete('cascade');
                $table->foreign('field_id')
                    ->references('id')
                    ->on('marketplace_activation_fields')
                    ->onDelete('set null');
            });
        }
    },

    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_activation_values');
        $schema->dropIfExists('marketplace_order_activations');
        $schema->dropIfExists('marketplace_activation_fields');

        if ($schema->hasTable('marketplace_products')
            && $schema->hasColumn('marketplace_products', 'manual_activation')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('manual_activation');
            });
        }
    },
];
