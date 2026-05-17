<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'github_repo')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->string('github_repo', 140)->nullable()->after('image');
                $table->string('github_permission', 20)->default('pull')->after('github_repo');
            });
        }
        if ($schema->hasTable('marketplace_order_items') && ! $schema->hasColumn('marketplace_order_items', 'github_username')) {
            $schema->table('marketplace_order_items', function (Blueprint $table) {
                $table->string('github_username', 100)->nullable()->after('download_limit');
                $table->string('github_status', 30)->nullable()->after('github_username');
                $table->unsignedBigInteger('github_invitation_id')->nullable()->after('github_status');
                $table->string('github_invitation_url', 255)->nullable()->after('github_invitation_id');
                $table->timestamp('github_invited_at')->nullable()->after('github_invitation_url');
                $table->text('github_last_error')->nullable()->after('github_invited_at');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'github_repo')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn(['github_repo', 'github_permission']);
            });
        }
        if ($schema->hasTable('marketplace_order_items') && $schema->hasColumn('marketplace_order_items', 'github_username')) {
            $schema->table('marketplace_order_items', function (Blueprint $table) {
                $table->dropColumn([
                    'github_username', 'github_status',
                    'github_invitation_id', 'github_invitation_url',
                    'github_invited_at', 'github_last_error',
                ]);
            });
        }
    },
];
