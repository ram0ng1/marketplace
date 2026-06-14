<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\User\User;
use Ramon\Marketplace\Seller;

/**
 * Avisa o vendedor de que sua loja foi aprovada (status virou active).
 *
 * Seller não tem ApiResource e não serializa como subject de notificação
 * (§46). Por isso o subject é o PRÓPRIO destinatário (User, serializável) e os
 * dados de exibição vão em getData() como IDs/strings públicas.
 */
class SellerApprovedBlueprint implements BlueprintInterface, AlertableInterface
{
    public function __construct(
        public Seller $seller,
        public User $recipient,
    ) {}

    public function getSubject(): ?AbstractModel
    {
        return $this->recipient;
    }

    public function getFromUser(): ?User
    {
        return null;
    }

    /**
     * @return array{store_name: string, username: string}
     */
    public function getData(): mixed
    {
        return [
            'store_name' => (string) $this->seller->store_name,
            'username'   => (string) $this->recipient->username,
        ];
    }

    public static function getType(): string
    {
        return 'sellerApproved';
    }

    public static function getSubjectModel(): string
    {
        return User::class;
    }
}
