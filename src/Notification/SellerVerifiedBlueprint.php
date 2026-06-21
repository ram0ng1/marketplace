<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\User\User;
use Ramon\Marketplace\Seller;

/**
 * Avisa o vendedor de que sua loja recebeu o selo de verificada (o admin ligou
 * `verified`). Distinto da aprovação (status active, ver SellerApprovedBlueprint):
 * é a verificação que acende o selo no estande. Só é enviado a quem tem a
 * permissão de vender (gate em UpdateSellerController).
 *
 * Seller não tem ApiResource e não serializa como subject (§46). O subject é o
 * PRÓPRIO destinatário (User, serializável); dados de exibição vão em getData().
 */
class SellerVerifiedBlueprint implements BlueprintInterface, AlertableInterface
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
        return 'sellerVerified';
    }

    public static function getSubjectModel(): string
    {
        return User::class;
    }
}
