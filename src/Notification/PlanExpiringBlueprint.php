<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Locale\TranslatorInterface;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\Notification\MailableInterface;
use Flarum\User\User;

/**
 * Avisa o assinante de que o plano está prestes a expirar (N dias antes de
 * current_period_end). Disparado pelo comando agendado
 * marketplace:plan-expiry-reminder quando o plano tem `plan_expiry_reminder_days`
 * definido e ainda não foi lembrado neste ciclo.
 *
 * O plano (Product) não serializa como subject de notificação (§46); por isso o
 * subject é o PRÓPRIO destinatário (User, serializável) e os dados de exibição
 * vão em getData() como IDs/strings/inteiros (§19).
 */
class PlanExpiringBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'planExpiring';

    public function __construct(
        public User $recipient,
        public int $planId,
        public string $planName,
        public int $days,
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
     * @return array{plan_id: int, plan_name: string, days: int}
     */
    public function getData(): mixed
    {
        return [
            'plan_id'   => $this->planId,
            'plan_name' => $this->planName,
            'days'      => $this->days,
        ];
    }

    public function getEmailViews(): array
    {
        return [
            'text' => 'ramon-marketplace::emails.plan-expiring',
            'html' => 'ramon-marketplace::emails.plan-expiring-html',
        ];
    }

    public function getEmailSubject(TranslatorInterface $translator): string
    {
        return $translator->trans('ramon-marketplace.email.plan_expiring.subject', [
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
