<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Locale\TranslatorInterface;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\Notification\MailableInterface;
use Flarum\User\User;

/**
 * Avisa o usuário de que ganhou um plano (entrou no tier). Disparado pela
 * reconciliação de planos quando a posse passa a existir e o plano tem o toggle
 * `plan_notify` ligado.
 *
 * O plano (Product) não serializa como subject de notificação (§46); por isso o
 * subject é o PRÓPRIO destinatário (User, serializável) e os dados de exibição
 * vão em getData() como IDs/strings (§19).
 */
class PlanActivatedBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'planActivated';

    public function __construct(
        public User $recipient,
        public int $planId,
        public string $planName,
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
     * @return array{plan_id: int, plan_name: string}
     */
    public function getData(): mixed
    {
        return [
            'plan_id'   => $this->planId,
            'plan_name' => $this->planName,
        ];
    }

    public function getEmailViews(): array
    {
        return [
            'text' => 'ramon-marketplace::emails.plan-activated',
            'html' => 'ramon-marketplace::emails.plan-activated-html',
        ];
    }

    public function getEmailSubject(TranslatorInterface $translator): string
    {
        return $translator->trans('ramon-marketplace.email.plan_activated.subject', [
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
