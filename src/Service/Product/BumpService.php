<?php

namespace Ramon\Marketplace\Service\Product;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Ramon\Marketplace\Post\ProductBumpedPost;
use Ramon\Marketplace\Product;

/**
 * Regras do "subir anúncio" (bump): intervalo mínimo entre subidas, com janela
 * menor para assinantes de um plano (pertencentes ao grupo premium configurado).
 * Ao subir um produto vinculado a uma discussão, a discussão também flutua no
 * topo do fórum (marcador de evento + last_posted_at). Ver CLAUDE.md §62.
 */
class BumpService
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    /** Kill-switch do recurso de bump. */
    public function enabled(): bool
    {
        return (bool) $this->settings->get('marketplace.bump_enabled', '1');
    }

    /**
     * O ator tem tier premium de bump: existe um grupo premium configurado E o
     * usuário pertence a ele. Sem grupo configurado, ninguém é premium.
     */
    public function isPremium(?User $user): bool
    {
        if ($user === null || $user->isGuest()) {
            return false;
        }
        $groupId = (int) $this->settings->get('marketplace.bump_premium_group_id', 0);
        if ($groupId <= 0) {
            return false;
        }
        return $user->groups()->where('groups.id', $groupId)->exists();
    }

    /** Intervalo mínimo (horas) entre subidas para este ator. */
    public function cooldownHours(?User $user): int
    {
        $key = $this->isPremium($user) ? 'marketplace.bump_cooldown_hours_premium' : 'marketplace.bump_cooldown_hours';
        $default = $this->isPremium($user) ? 6 : 24;
        return max(0, (int) $this->settings->get($key, (string) $default));
    }

    /**
     * Quando o produto poderá ser subido de novo por este ator. NULL = já pode
     * (nunca subiu ou cooldown zero).
     */
    public function nextAllowedAt(Product $product, ?User $user): ?Carbon
    {
        $hours = $this->cooldownHours($user);
        if ($hours <= 0 || $product->bumped_at === null) {
            return null;
        }
        $next = $product->bumped_at->copy()->addHours($hours);
        return $next->isFuture() ? $next : null;
    }

    public function canBump(Product $product, ?User $user): bool
    {
        return $this->enabled() && $this->nextAllowedAt($product, $user) === null;
    }

    /**
     * Sobe o produto (bumped_at = agora) e, se houver discussão vinculada,
     * flutua ela no topo do fórum: mescla um marcador de evento na thread e
     * atualiza last_posted_at. As duas escritas ocorrem numa transação (§62).
     */
    public function bump(Product $product, User $user): void
    {
        $product->getConnection()->transaction(function () use ($product, $user) {
            $product->bumped_at = Carbon::now();
            $product->save();

            $discussion = $product->discussion;
            if ($discussion !== null && $discussion->exists) {
                $post = ProductBumpedPost::reply((int) $discussion->id, (int) $user->id);
                $discussion->mergePost($post);
                $discussion->last_posted_at = Carbon::now();
                $discussion->last_posted_user_id = (int) $user->id;
                $discussion->save();
            }
        });
    }
}
