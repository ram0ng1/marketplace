<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Locale\TranslatorInterface;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\Notification\MailableInterface;
use Flarum\User\User;

/**
 * Lembra o comprador de que deixou itens no carrinho. Disparado pelo
 * NotifyAbandonedCartsCommand quando o carrinho fica ocioso além da janela
 * configurada. Subject = destinatário (§46); só o número de itens em getData
 * (§19). O carrinho real é rehidratado pela SPA.
 */
class AbandonedCartBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'abandonedCart';

    public function __construct(
        public User $recipient,
        public int $itemCount,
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
     * @return array{item_count: int}
     */
    public function getData(): mixed
    {
        return ['item_count' => $this->itemCount];
    }

    public function getEmailViews(): array
    {
        return [
            'text' => 'ramon-marketplace::emails.abandoned-cart',
            'html' => 'ramon-marketplace::emails.abandoned-cart-html',
        ];
    }

    public function getEmailSubject(TranslatorInterface $translator): string
    {
        return $translator->trans('ramon-marketplace.email.abandoned_cart.subject');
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
