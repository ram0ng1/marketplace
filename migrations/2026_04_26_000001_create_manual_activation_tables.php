<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Ativação manual de serviços.
 *
 * - marketplace_products: coluna manual_activation (toggle por produto)
 * - marketplace_activation_fields: campos configuráveis por produto
 *   (ex.: "IP do servidor", "Credenciais", "Guia de acesso")
 * - marketplace_order_activations: dados de ativação por pedido
 *   (notas do admin, status, timestamp da ativação)
 * - marketplace_activation_values: valores preenchidos pelo admin por campo
 *   (texto + caminho opcional de imagem de instrução)
 */
return [
    'up' => function (Builder $schema) {
        // ── Coluna no produto ─────────────────────────────────────────────
        if ($schema->hasTable('marketplace_products')
            && ! $schema->hasColumn('marketplace_products', 'manual_activation')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->boolean('manual_activation')->default(false)->after('is_saas');
            });
        }

        // ── Campos template por produto ───────────────────────────────────
        if (! $schema->hasTable('marketplace_activation_fields')) {
            $schema->create('marketplace_activation_fields', function (Blueprint $table) {
                $table->id();
                $table->unsignedInteger('product_id');
                $table->string('label', 200);
                $table->enum('type', ['text', 'textarea'])->default('text');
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

        // ── Ativação por pedido ───────────────────────────────────────────
        if (! $schema->hasTable('marketplace_order_activations')) {
            $schema->create('marketplace_order_activations', function (Blueprint $table) {
                $table->id();
                $table->unsignedInteger('order_id');
                $table->text('admin_notes')->nullable();
                $table->enum('status', ['pending', 'activated'])->default('pending');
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

        // ── Valores por campo por ativação ────────────────────────────────
        if (! $schema->hasTable('marketplace_activation_values')) {
            $schema->create('marketplace_activation_values', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('activation_id');
                // nullable: campo pode ter sido deletado depois da ativação
                $table->unsignedBigInteger('field_id')->nullable();
                // label denormalizado para preservar histórico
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
