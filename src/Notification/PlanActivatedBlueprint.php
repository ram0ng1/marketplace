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
 *
 * E-mail de boas-vindas customizado (Fase 2): quando o admin preenche assunto
 * e/ou corpo do plano, eles substituem o texto padrão NO E-MAIL (o alerta in-app
 * continua o texto curto padrão). Os tokens `{plano}` e `{usuario}` são trocados
 * por str_replace literal — NUNCA pelo translator (evita o XSS-de-tradução do
 * §22). O texto é tratado como texto puro (escapado na view com {{ }}, §9.4).
 */
class PlanActivatedBlueprint implements BlueprintInterface, AlertableInterface, MailableInterface
{
    public const TYPE = 'planActivated';

    public function __construct(
        public User $recipient,
        public int $planId,
        public string $planName,
        public ?string $customSubject = null,
        public ?string $customBody = null,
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
        $custom = trim((string) $this->customSubject);
        if ($custom !== '') {
            return $this->applyTokens($custom);
        }

        return $translator->trans('ramon-marketplace.email.plan_activated.subject', [
            'plan' => $this->planName,
        ]);
    }

    /**
     * Corpo de e-mail customizado já com os tokens substituídos, ou null para a
     * view cair no texto padrão localizado. Texto puro: a view escapa.
     */
    public function getCustomEmailBody(): ?string
    {
        $custom = trim((string) $this->customBody);
        if ($custom === '') {
            return null;
        }

        return $this->applyTokens($custom);
    }

    /**
     * Troca literal dos tokens admin-authored. Sem translator (§22): str_replace
     * puro de `{plano}` e `{usuario}`.
     */
    protected function applyTokens(string $text): string
    {
        return str_replace(
            ['{plano}', '{usuario}'],
            [$this->planName, $this->recipient->display_name ?? $this->recipient->username ?? ''],
            $text,
        );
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
