<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Locale\TranslatorInterface;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\Notification\MailableInterface;
use Flarum\User\User;

/**
 * Avisa o comprador de que um item que ele já comprou ganhou uma versão nova
 * (release importada do GitHub, ou upload manual). Disparado pelo
 * NotifyProductVersionJob quando uma versão RECENTE é importada.
 *
 * O produto não serializa como subject de notificação (§46); o subject é o
 * próprio destinatário (User, serializável) e os dados de exibição vão em
 * getData() como IDs/strings (§19).
 */
class ProductVersionBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'productVersion';

    public function __construct(
        public User $recipient,
        public int $productId,
        public string $productName,
        public string $version,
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
     * @return array{product_id: int, product_name: string, version: string}
     */
    public function getData(): mixed
    {
        return [
            'product_id'   => $this->productId,
            'product_name' => $this->productName,
            'version'      => $this->version,
        ];
    }

    public function getEmailViews(): array
    {
        return [
            'text' => 'ramon-marketplace::emails.product-version',
            'html' => 'ramon-marketplace::emails.product-version-html',
        ];
    }

    public function getEmailSubject(TranslatorInterface $translator): string
    {
        return $translator->trans('ramon-marketplace.email.product_version.subject', [
            'product' => $this->productName,
            'version' => $this->version,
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
