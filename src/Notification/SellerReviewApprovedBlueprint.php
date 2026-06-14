<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\User\User;
use Ramon\Marketplace\SellerReview;

/**
 * Avisa o autor de que sua avaliação de uma loja foi aprovada/publicada
 * (approved virou true).
 *
 * SellerReview não tem ApiResource e não serializa como subject (§46). O
 * subject é o PRÓPRIO destinatário (User, serializável); store_name e o
 * username do dono da loja vão em getData() para montar o link /u/{username}/seller.
 */
class SellerReviewApprovedBlueprint implements BlueprintInterface, AlertableInterface
{
    public function __construct(
        public SellerReview $review,
        public User $recipient,
        public string $storeName,
        public string $storeUsername,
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
            'store_name' => $this->storeName,
            'username'   => $this->storeUsername,
        ];
    }

    public static function getType(): string
    {
        return 'sellerReviewApproved';
    }

    public static function getSubjectModel(): string
    {
        return User::class;
    }
}
