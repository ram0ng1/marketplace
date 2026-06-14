<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Locale\TranslatorInterface;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\Notification\MailableInterface;
use Flarum\User\User;

/**
 * Avisa a equipe (admins + vendedor do produto, se houver) de que alguém ganhou
 * um plano. Disparado pela reconciliação de planos quando a posse passa a
 * existir e o plano tem o toggle `plan_notify_admin` ligado.
 *
 * O plano (Product) e o assinante não serializam como subject (§46); por isso o
 * subject é o PRÓPRIO destinatário (User da equipe, serializável) e os dados de
 * exibição vão em getData() como IDs/strings (§19).
 */
class PlanSubscribedAdminBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'planSubscribedAdmin';

    public function __construct(
        public User $recipient,
        public int $planId,
        public string $planName,
        public string $subscriberName,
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
     * @return array{plan_id: int, plan_name: string, subscriber: string}
     */
    public function getData(): mixed
    {
        return [
            'plan_id'    => $this->planId,
            'plan_name'  => $this->planName,
            'subscriber' => $this->subscriberName,
        ];
    }

    public function getEmailViews(): array
    {
        return [
            'text' => 'ramon-marketplace::emails.plan-subscribed-admin',
            'html' => 'ramon-marketplace::emails.plan-subscribed-admin-html',
        ];
    }

    public function getEmailSubject(TranslatorInterface $translator): string
    {
        return $translator->trans('ramon-marketplace.email.plan_subscribed_admin.subject', [
            'plan' => $this->planName,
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
