<?php

namespace Ramon\Marketplace\Service\Invite;

use Flarum\User\User;
use Ramon\Marketplace\ProductGrant;
use Ramon\Marketplace\ProductInvite;
use Ramon\Marketplace\Service\OrderFactory;
use Ramon\Marketplace\Service\ProductOwnership;

/**
 * Resgata um convite dentro de uma transação com lock. Devolve um array
 * com `error` (motivo do bloqueio) ou com os artefatos criados/encontrados
 * (`order`, `grant`, `product`, `invite`, `mode`, `duplicate`).
 */
class InviteClaimExecutor
{
    public function __construct(
        protected OrderFactory $factory,
        protected ProductOwnership $ownership,
    ) {}

    /**
     * Transação aberta via `ProductInvite::query()->getConnection()` em vez
     * de injetar `ConnectionInterface` direto (convenção Flarum §10). A
     * model `ProductInvite` é a tabela principal lock-protected na execução
     * (via `lockForUpdate()` no `run()`), então sua connection é a fonte
     * autoritativa.
     *
     * @return array<string,mixed>
     */
    public function execute(string $tokenHash, User $actor): array
    {
        return ProductInvite::query()->getConnection()->transaction(
            fn () => $this->run($tokenHash, $actor)
        );
    }

    /**
     * @return array<string,mixed>
     */
    protected function run(string $tokenHash, User $actor): array
    {
        $invite = ProductInvite::where('token_hash', $tokenHash)->lockForUpdate()->first();
        if (! $invite) {
            return ['error' => 'not_found'];
        }
        if ($invite->isRevoked()) {
            return ['error' => 'revoked'];
        }
        if ($invite->isExpired()) {
            return ['error' => 'expired'];
        }
        $product = $invite->product()->first();
        if (! $product || ! $product->active) {
            return ['error' => 'product_unavailable'];
        }

        $isComp  = $invite->isComp();
        $isTrial = ! $isComp && $invite->hasTrial();
        $isFree  = ! $isComp && ! $isTrial && $product->isFree();
        $createsOrder = $isComp || $isTrial || $isFree;

        if ($duplicate = $this->detectDuplicate($actor, $product, $invite, $isComp, $isTrial, $isFree, $createsOrder)) {
            return $duplicate;
        }

        if ($invite->isExhausted()) {
            return ['error' => 'exhausted'];
        }

        if ($createsOrder) {
            return $this->createOrderClaim($actor, $product, $invite, $isComp, $isTrial, $isFree);
        }

        return $this->createGrantClaim($actor, $product, $invite);
    }

    /**
     * @return array<string,mixed>|null
     */
    protected function detectDuplicate(
        User $actor,
        $product,
        ProductInvite $invite,
        bool $isComp,
        bool $isTrial,
        bool $isFree,
        bool $createsOrder,
    ): ?array {
        if ($createsOrder) {
            $existing = $this->factory->findActiveOrder($actor, $product);
            if ($existing) {
                return [
                    'order'     => $existing,
                    'grant'     => null,
                    'product'   => $product,
                    'invite'    => $invite,
                    'mode'      => $this->modeLabel($isComp, $isTrial, $isFree),
                    'duplicate' => true,
                ];
            }
            return null;
        }

        if ($this->factory->findActiveOrder($actor, $product)) {
            return [
                'order'             => null,
                'grant'             => null,
                'product'           => $product,
                'invite'            => $invite,
                'mode'              => 'paid',
                'duplicate'         => true,
                'already_purchased' => true,
            ];
        }
        if ($this->ownership->hasActiveGrant($actor, $product)) {
            return [
                'order'     => null,
                'grant'     => $this->findGrant((int) $actor->id, (int) $product->id),
                'product'   => $product,
                'invite'    => $invite,
                'mode'      => 'paid',
                'duplicate' => true,
            ];
        }
        return null;
    }

    /**
     * @return array<string,mixed>
     */
    protected function createOrderClaim(User $actor, $product, ProductInvite $invite, bool $isComp, bool $isTrial, bool $isFree): array
    {
        $factoryResult = $this->factory->createGrantOrder(
            $actor,
            $product,
            $invite,
            null,
            $isTrial ? (int) $invite->trial_days : 0,
        );
        if ($factoryResult['created']) {
            $invite->increment('used_count');
        }

        if ($isTrial && $factoryResult['created']) {
            ProductGrant::firstOrCreate(
                ['product_id' => $product->id, 'user_id' => $actor->id],
                ['invite_id' => $invite->id]
            );
        }

        return [
            'order'     => $factoryResult['order'],
            'grant'     => null,
            'product'   => $product,
            'invite'    => $invite,
            'mode'      => $this->modeLabel($isComp, $isTrial, $isFree),
            'duplicate' => $factoryResult['duplicate'],
        ];
    }

    /**
     * @return array<string,mixed>
     */
    protected function createGrantClaim(User $actor, $product, ProductInvite $invite): array
    {
        $grant = ProductGrant::create([
            'product_id' => $product->id,
            'user_id'    => $actor->id,
            'invite_id'  => $invite->id,
        ]);
        $invite->increment('used_count');

        return [
            'order'     => null,
            'grant'     => $grant,
            'product'   => $product,
            'invite'    => $invite,
            'mode'      => 'paid',
            'duplicate' => false,
        ];
    }

    protected function modeLabel(bool $isComp, bool $isTrial, bool $isFree): string
    {
        if ($isComp)  return 'comp';
        if ($isTrial) return 'trial';
        if ($isFree)  return 'free';
        return 'paid';
    }

    protected function findGrant(int $userId, int $productId): ?ProductGrant
    {
        return ProductGrant::where('user_id', $userId)
            ->where('product_id', $productId)
            ->whereNull('revoked_at')
            ->first();
    }
}
