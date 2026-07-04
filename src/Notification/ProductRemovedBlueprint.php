<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Locale\TranslatorInterface;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\Notification\MailableInterface;
use Flarum\User\User;

/**
 * Avisa o dono do produto (vendedor) de que o produto foi removido/desativado
 * após uma denúncia (takedown de moderação). O subject é o próprio destinatário
 * (§46); dados de exibição em getData são IDs/scalars (§19). Não carrega a nota
 * do moderador — pode ser interna.
 */
class ProductRemovedBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'marketplaceProductRemoved';

    public function __construct(
        public User $recipient,
        public int $productId,
        public string $productName,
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
     * @return array{product_id: int, product_name: string}
     */
    public function getData(): mixed
    {
        return [
            'product_id'   => $this->productId,
            'product_name' => $this->productName,
        ];
    }

    public function getEmailViews(): array
    {
        return [
            'text' => 'ramon-marketplace::emails.product-removed',
            'html' => 'ramon-marketplace::emails.product-removed-html',
        ];
    }

    public function getEmailSubject(TranslatorInterface $translator): string
    {
        return $translator->trans('ramon-marketplace.email.product_removed.subject', [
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
