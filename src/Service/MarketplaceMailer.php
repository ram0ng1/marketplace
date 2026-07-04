<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Http\UrlGenerator;
use Flarum\Locale\TranslatorInterface;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Contracts\Mail\Mailer;
use Illuminate\Mail\Message;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\GiftCard;
use Ramon\Marketplace\NotificationLog;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\Subscription;
use Ramon\Marketplace\Support\BootSettings;

class MarketplaceMailer
{
    public function __construct(
        protected Mailer $mailer,
        protected TranslatorInterface $translator,
        protected SettingsRepositoryInterface $settings,
        protected UrlGenerator $url,
        protected LoggerInterface $logger,
        protected CurrencyFormatter $currency,
        protected BootSettings $boot,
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
        $subject = preg_replace('/[\r\n\0]+/u', ' ', trim($subject)) ?? $subject;
        $subject = mb_substr($subject, 0, 200);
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

    public function sendRenewalReminder(Subscription $sub): bool
    {
        if (! $this->isEnabled('renewal')) return false;
        $sub->loadMissing('user', 'product');
        if (! $sub->user?->email || ! $sub->product) return false;
        if ($sub->cancel_at_period_end) return false;
        if (! in_array($sub->status, ['active', 'trialing'], true)) return false;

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

    public function sendExpired(Subscription $sub, string $reason = 'expired'): bool
    {
        if (! $this->isEnabled('expired')) return false;
        $sub->loadMissing('user', 'product');
        if (! $sub->user?->email || ! $sub->product) return false;

        $forum   = $this->forumTitle();
        $name    = $sub->user->display_name ?? 'Cliente';
        $product = $sub->product->name;
        $shop    = $this->url->to('forum')->base() . $this->boot->shopPath();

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

    public function sendManualSubscriptionWelcome(Subscription $sub): bool
    {
        if (! $this->isEnabled('manual_welcome')) return false;
        $sub->loadMissing('user', 'product');
        if (! $sub->user?->email || ! $sub->product) return false;

        $forum    = $this->forumTitle();
        $name     = $sub->user->display_name ?? 'Cliente';
        $product  = $sub->product->name;
        $status   = $sub->status;
        $renews   = $this->fmt($sub->current_period_end);
        $myUrl    = $this->url->to('forum')->base() . '/my/subscriptions';

        $subject = "[$forum] Sua assinatura de \"$product\" foi registrada";

        $text = <<<TXT
Olá, $name!

Seu acesso ao "$product" foi cadastrado no nosso marketplace.

Detalhes da assinatura:
- Produto: $product
- Status: $status
- Próxima renovação: $renews

Você pode acompanhar tudo (chave de licença, datas e cancelamento) na sua área:
$myUrl

Se algum dado estiver incorreto, responda este e-mail que ajustamos.

— Equipe $forum
TXT;

        return $this->send(
            $sub->user->email, $subject, $text,
            'manual_welcome', $sub->user_id, 'subscription', $sub->id
        );
    }

    public function sendWelcome(Order $order, ?string $resetUrl = null): bool
    {
        if (! $this->isEnabled('welcome')) return false;
        if (! $order->email) return false;

        $forum = $this->forumTitle();
        $name  = $order->full_name ?? 'Cliente';
        $myUrl = $this->url->to('forum')->base() . '/my/marketplace';

        $subject = "[$forum] Obrigado pela sua compra!";

        $accountBlock = $resetUrl
            ? <<<ACCT

Uma conta foi criada automaticamente para você no $forum. Para definir sua senha e acessar seus downloads, clique no link:
$resetUrl

(O link expira em 24 horas. Após isso, use "Esqueci a senha".)
ACCT
            : '';

        $text = <<<TXT
Olá, $name!

Obrigado pela sua compra. Pedido: {$order->reference}.{$accountBlock}

Acesse sua área para downloads, pacotes Composer e detalhes do pedido:
$myUrl

— Equipe $forum
TXT;

        return $this->send(
            $order->email, $subject, $text,
            'welcome', $order->user_id, 'order', $order->id
        );
    }

    public function sendActivationDelivered(OrderActivation $activation): bool
    {
        if (! $this->isEnabled('activation')) return false;

        $activation->loadMissing('order');
        $order = $activation->order;
        if (! $order || ! $order->email) return false;

        $forum  = $this->forumTitle();
        $name   = $order->full_name ?: 'Cliente';
        $myUrl  = $this->url->to('forum')->base() . '/my/orders/' . $order->id;

        $notes = trim((string) $activation->admin_notes);
        $notesBlock = $notes !== ''
            ? "\nObservação:\n{$notes}\n"
            : '';

        $subject = "[$forum] Seu serviço foi ativado — pedido {$order->reference}";

        $text = <<<TXT
Olá, $name!

Boa notícia: seu serviço do pedido {$order->reference} acabou de ser ativado e está pronto para uso.
{$notesBlock}
Você pode consultar todos os detalhes de acesso na sua área:
$myUrl

Qualquer dúvida, é só responder este e-mail.

— Equipe $forum
TXT;

        return $this->send(
            $order->email, $subject, $text,
            'activation_delivered', $order->user_id, 'order', $order->id
        );
    }

    /**
     * Entrega o gift card ao destinatário: código, valor e como resgatar. O
     * destinatário é recipient_email quando informado, senão o comprador.
     */
    public function sendGiftCard(GiftCard $card, ?string $fallbackEmail = null): bool
    {
        $email = $card->recipient_email ?: $fallbackEmail;
        if (! $email) return false;

        $forum  = $this->forumTitle();
        $name   = $card->recipient_name ?: 'Olá';
        $amount = $this->currency->format((float) $card->initial_amount);
        $code   = $card->code;
        $shop   = $this->url->to('forum')->base() . $this->boot->shopPath();
        $note   = trim((string) $card->message);
        $noteBlock = $note !== '' ? "\nMensagem de quem enviou:\n\"$note\"\n" : '';

        $subject = "[$forum] Você recebeu um gift card de $amount";

        $text = <<<TXT
$name!

Você recebeu um gift card de $amount para usar no $forum.
{$noteBlock}
Seu código: $code

Para usar, adicione produtos ao carrinho e informe o código no checkout. O valor é abatido do total e o saldo restante fica guardado para uma próxima compra.

Comece por aqui:
$shop

— Equipe $forum
TXT;

        return $this->send(
            $email, $subject, $text,
            'gift_card', $card->purchaser_id, 'gift_card', $card->id
        );
    }

    public function sendPoolExhausted(Order $order, array $items, bool $refunded): bool
    {
        if (! $order->email) return false;

        $forum = $this->forumTitle();
        $name  = $order->full_name ?? 'Cliente';
        $myUrl = $this->url->to('forum')->base() . '/my/orders/' . $order->id;

        $itemList = '';
        foreach ($items as $i) {
            $itemList .= "  • {$i->product_name}\n";
        }
        $itemList = rtrim($itemList) ?: '  • (item)';

        $subject = $refunded
            ? "[$forum] Estoque esgotado — reembolso processado"
            : "[$forum] Estoque esgotado — verificando o pedido {$order->reference}";

        $body = $refunded
            ? "infelizmente o(s) item(s) abaixo esgotaram entre o seu pagamento e a entrega:\n\n$itemList\n\nUm reembolso automático foi disparado pela Stripe e voltará para o seu meio de pagamento original em até 5 a 10 dias úteis."
            : "infelizmente o(s) item(s) abaixo esgotaram entre o seu pagamento e a entrega:\n\n$itemList\n\nNossa equipe vai processar o reembolso manualmente e te avisar em breve. Pedimos desculpas pelo transtorno.";

        $text = <<<TXT
Olá, $name!

$body

Você pode acompanhar o pedido em:
$myUrl

— Equipe $forum
TXT;

        return $this->send(
            $order->email, $subject, $text,
            'pool_exhausted', $order->user_id, 'order', $order->id
        );
    }
}
