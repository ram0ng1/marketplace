<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Locale\TranslatorInterface;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\Notification\MailableInterface;
use Flarum\User\User;

/**
 * Avisa o usuário de que perdeu um plano (saiu do tier). Disparado pela
 * reconciliação de planos quando a posse deixa de existir e o plano tem o toggle
 * `plan_notify` ligado.
 *
 * O plano (Product) não serializa como subject de notificação (§46); por isso o
 * subject é o PRÓPRIO destinatário (User, serializável) e os dados de exibição
 * vão em getData() como IDs/strings (§19).
 */
class PlanCancelledBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'planCancelled';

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
            'text' => 'ramon-marketplace::emails.plan-cancelled',
            'html' => 'ramon-marketplace::emails.plan-cancelled-html',
        ];
    }

    public function getEmailSubject(TranslatorInterface $translator): string
    {
        return $translator->trans('ramon-marketplace.email.plan_cancelled.subject', [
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
