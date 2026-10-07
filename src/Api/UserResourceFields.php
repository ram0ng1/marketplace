<?php

namespace Ramon\Marketplace\Api;

use Flarum\Api\Schema;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\ReviewDirectory;
use Ramon\Marketplace\Service\SellerDirectory;

/**
 * Campos do marketplace acoplados ao UserResource do core. Extrai os campos que
 * antes estavam em closures no extend.php para uma classe com injeção via
 * construtor — o conector de fields aceita class-string e resolve pelo container
 * (ContainerUtil::wrapCallback), eliminando o helper global resolve(). Espelha o
 * molde de flarum/suspend (UserResourceFields) e flarum/likes — CLAUDE.md §6/§44.3.
 *
 * Self-only (sem N+1 em listagens) para status da loja e permissão de vender;
 * SellerDirectory/ReviewDirectory devolvem valores diferidos para os campos
 * públicos (selo de loja ativa e contagem de avaliações): uma query `whereIn`
 * por diretório cobre só os usuários da resposta, não a tabela inteira.
 */
class UserResourceFields
{
    public function __construct(
        protected SellerDirectory $sellers,
        protected ReviewDirectory $reviews,
    ) {}

    /**
     * @return list<\Tobyz\JsonApiServer\Schema\Field\Field>
     */
    public function __invoke(): array
    {
        return [
            Schema\Str::make('marketplaceStoreStatus')
                ->visible(fn ($user, $context) => (int) $context->getActor()->id === (int) $user->id)
                ->get(function ($user, $context) {
                    if ((int) $context->getActor()->id !== (int) $user->id) {
                        return null;
                    }

                    return Seller::query()->where('user_id', (int) $user->id)->value('status');
                }),
            Schema\Boolean::make('marketplaceCanSell')
                ->visible(fn ($user, $context) => (int) $context->getActor()->id === (int) $user->id)
                ->get(fn ($user, $context) => (int) $context->getActor()->id === (int) $user->id
                    && $user->hasPermission('marketplace.sell')),
            Schema\Boolean::make('marketplaceSellerActive')
                ->get(fn ($user) => $this->sellers->defer((int) $user->id)),
            Schema\Integer::make('marketplaceReviewsCount')
                ->get(fn ($user) => $this->reviews->defer((int) $user->id)),
        ];
    }
}
