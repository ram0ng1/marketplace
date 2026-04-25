<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Http\UrlGenerator;
use Flarum\Locale\TranslatorInterface;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Contracts\Mail\Mailer;
use Illuminate\Mail\Message;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\NotificationLog;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Subscription;

/**
 * Envia e-mails do marketplace (renovação, expirado, boas-vindas)
 * usando o Mailer do Flarum (Laravel). Templates inline em texto e
 * HTML simples — sem dependência de blade. Cada método é idempotente
 * via setting flag `last_*_sent` no próprio Subscription pra não
 * disparar duplicado quando o cron rodar várias vezes.
 */
class MarketplaceMailer
{
    public function __construct(
        protected Mailer $mailer,
        protected TranslatorInterface $translator,
        protected SettingsRepositoryInterface $settings,
        protected UrlGenerator $url,
        protected LoggerInterface $logger,
        protected CurrencyFormatter $currency,
    ) {}

    protected function isEnabled(string $type): bool
    {
        $key = 'marketplace.email_' . $type . '_enabled';
        return (bool) $this->settings->get($key, '1');
    }

    protected function forumTitle(): string
    {
        return (string) $this->settings->get('forum_title', 'Marketplace');
    }

    protected function send(
        string $email,
        string $subject,
        string $textBody,
        string $type,
        ?int $userId = null,
        ?string $relatedType = null,
        ?int $relatedId = null
    ): bool {
        if (! $email) return false;
        $sent = true;
        $error = null;
        try {
            $this->mailer->raw($textBody, function (Message $message) use ($email, $subject) {
                $message->to($email)->subject($subject);
            });
        } catch (\Throwable $e) {
            $sent = false;
            $error = $e->getMessage();
            $this->logger->warning('[marketplace] mailer failed: ' . $error);
        }

        // Registra TODA tentativa — permite ao admin ver no histórico do
        // cliente também os envios que falharam, com a mensagem de erro.
        try {
            NotificationLog::create([
                'user_id'      => $userId,
                'email'        => $email,
                'type'         => $type,
                'subject'      => $subject,
                'body'         => $textBody,
                'related_type' => $relatedType,
                'related_id'   => $relatedId,
                'status'       => $sent ? 'sent' : 'failed',
                'error'        => $error,
            ]);
        } catch (\Throwable $e) {
            // Falha ao gravar log não deve quebrar o envio — apenas loga.
            $this->logger->warning('[marketplace] notification log failed: ' . $e->getMessage());
        }

        return $sent;
    }

    protected function fmt(?Carbon $d): string
    {
        if (! $d) return '—';
        return $d->setTimezone('America/Sao_Paulo')->format('d/m/Y');
    }

    protected function priceLabel(Subscription $sub): string
    {
        $p = $sub->product;
        if (! $p) return '';
        $cycle = $p->billing_cycle === 'yearly' ? '/ano' : '/mês';
        return $this->currency->format((float) $p->price) . ' ' . $cycle;
    }

    /**
     * Aviso de renovação próxima — chamar pra subs com period_end nos
     * próximos N dias. O period_end vem do Stripe (ou manual).
     */
    public function sendRenewalReminder(Subscription $sub): bool
    {
        if (! $this->isEnabled('renewal')) return false;
        $sub->loadMissing('user', 'product');
        if (! $sub->user?->email || ! $sub->product) return false;

        $forum    = $this->forumTitle();
        $name     = $sub->user->display_name ?? 'Cliente';
        $product  = $sub->product->name;
        $endDate  = $this->fmt($sub->current_period_end);
        $price    = $this->priceLabel($sub);
        $manageUrl = $this->url->to('forum')->base() . '/my/subscriptions';

        $subject = "[$forum] Sua assinatura de \"$product\" vai renovar em $endDate";

        $text = <<<TXT
Olá, $name!

Este é um lembrete de que sua assinatura de "$product" vai renovar em $endDate.

Valor da próxima cobrança: $price
Gerenciar assinatura: $manageUrl

Se quiser cancelar, faça isso antes da data de renovação na sua área "Minhas assinaturas".

— Equipe $forum
TXT;

        return $this->send(
            $sub->user->email, $subject, $text,
            'renewal_reminder', $sub->user_id, 'subscription', $sub->id
        );
    }

    /**
     * Aviso de assinatura expirada / cancelada / falha de pagamento.
     */
    public function sendExpired(Subscription $sub, string $reason = 'expired'): bool
    {
        if (! $this->isEnabled('expired')) return false;
        $sub->loadMissing('user', 'product');
        if (! $sub->user?->email || ! $sub->product) return false;

        $forum   = $this->forumTitle();
        $name    = $sub->user->display_name ?? 'Cliente';
        $product = $sub->product->name;
        $shop    = $this->url->to('forum')->base() . '/shop';

        $reasonText = match ($reason) {
            'past_due' => 'Falha no pagamento',
            'canceled' => 'Cancelada',
            default    => 'Expirada',
        };

        $subject = "[$forum] Sua assinatura de \"$product\" terminou ($reasonText)";

        $text = <<<TXT
Olá, $name!

Sua assinatura de "$product" terminou ($reasonText).

Você não terá mais acesso aos recursos pagos a partir de agora. Se quiser reativar, basta refazer a assinatura na loja:

$shop

— Equipe $forum
TXT;

        return $this->send(
            $sub->user->email, $subject, $text,
            'subscription_expired', $sub->user_id, 'subscription', $sub->id
        );
    }

    /**
     * E-mail de boas-vindas após primeiro pedido pago.
     */
    public function sendWelcome(Order $order): bool
    {
        if (! $this->isEnabled('welcome')) return false;
        if (! $order->email) return false;

        $forum   = $this->forumTitle();
        $name    = $order->full_name ?? 'Cliente';
        $myUrl   = $this->url->to('forum')->base() . '/my/marketplace';

        $subject = "[$forum] Obrigado pela sua compra!";

        $text = <<<TXT
Olá, $name!

Obrigado pela sua compra. Pedido: {$order->reference}.

Acesse sua área para downloads, pacotes Composer e detalhes do pedido:
$myUrl

— Equipe $forum
TXT;

        return $this->send(
            $order->email, $subject, $text,
            'welcome', $order->user_id, 'order', $order->id
        );
    }
}
