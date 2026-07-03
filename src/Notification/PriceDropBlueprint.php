<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Locale\TranslatorInterface;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\Notification\MailableInterface;
use Flarum\User\User;

/**
 * Avisa quem tem o produto na wishlist de que o preço caiu. Disparado pelo
 * NotifyPriceDropJob quando um produto acompanhado baixa de preço. O subject é
 * o próprio destinatário (§46); dados de exibição vão em getData como
 * IDs/scalars (§19).
 */
class PriceDropBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'priceDrop';

    public function __construct(
        public User $recipient,
        public int $productId,
        public string $productName,
        public float $oldPrice,
        public float $newPrice,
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
     * @return array{product_id: int, product_name: string, old_price: float, new_price: float}
     */
    public function getData(): mixed
    {
        return [
            'product_id'   => $this->productId,
            'product_name' => $this->productName,
            'old_price'    => $this->oldPrice,
            'new_price'    => $this->newPrice,
        ];
    }

    public function getEmailViews(): array
    {
        return [
            'text' => 'ramon-marketplace::emails.price-drop',
            'html' => 'ramon-marketplace::emails.price-drop-html',
        ];
    }

    public function getEmailSubject(TranslatorInterface $translator): string
    {
        return $translator->trans('ramon-marketplace.email.price_drop.subject', [
            'product' => $this->productName,
        ]);
    }

    public static function getType(): string
    {
        return self::TYPE;
    }

    public static function getSubjectModel(): string
    {
        return User::class;
    }
}
