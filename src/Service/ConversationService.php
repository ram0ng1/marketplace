<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Notification\NotificationSyncer;
use Flarum\User\User;
use Ramon\Marketplace\Conversation;
use Ramon\Marketplace\ConversationMessage;
use Ramon\Marketplace\Notification\NewMessageBlueprint;
use Ramon\Marketplace\Seller;

/**
 * Regras do chat de suporte comprador-vendedor: resolver/abrir a conversa de
 * um par, postar mensagem de forma atômica (mensagem + last_message_at +
 * contador de não-lidas do destinatário) e marcar como lida.
 */
class ConversationService
{
    /** Tamanho máximo do corpo de uma mensagem. */
    public const MAX_BODY = 5000;

    public function __construct(
        protected NotificationSyncer $notifications,
    ) {}

    /**
     * Devolve a conversa do par (comprador, loja), criando-a na primeira
     * mensagem. O comprador nunca é o dono da própria loja.
     */
    public function openThread(User $buyer, Seller $seller): ?Conversation
    {
        if ((int) $seller->user_id === (int) $buyer->id) {
            return null;
        }

        return Conversation::query()->firstOrCreate(
            ['buyer_id' => (int) $buyer->id, 'seller_id' => (int) $seller->id],
            ['buyer_unread' => 0, 'seller_unread' => 0],
        );
    }

    /**
     * O ator participa desta conversa? É o comprador ou o dono da loja.
     */
    public function isParticipant(Conversation $conversation, User $actor): bool
    {
        if ((int) $conversation->buyer_id === (int) $actor->id) {
            return true;
        }
        $ownerId = $this->sellerOwnerId($conversation);

        return $ownerId !== null && $ownerId === (int) $actor->id;
    }

    /**
     * Posta uma mensagem: cria a linha, carimba last_message_at e incrementa o
     * contador de não-lidas do LADO que vai receber, tudo numa transação. A
     * notificação sai após o commit.
     */
    public function postMessage(Conversation $conversation, User $sender, string $body, ?string $attachmentPath = null): ConversationMessage
    {
        $body = trim(mb_substr($body, 0, self::MAX_BODY));
        $senderIsBuyer = (int) $conversation->buyer_id === (int) $sender->id;

        $message = Conversation::query()->getConnection()->transaction(function () use ($conversation, $sender, $body, $attachmentPath, $senderIsBuyer): ConversationMessage {
            $message = ConversationMessage::query()->create([
                'conversation_id' => (int) $conversation->id,
                'sender_id'       => (int) $sender->id,
                'body'            => $body,
                'attachment_path' => $attachmentPath,
            ]);

            $conversation->last_message_at = Carbon::now();
            if ($senderIsBuyer) {
                $conversation->seller_unread = (int) $conversation->seller_unread + 1;
            } else {
                $conversation->buyer_unread = (int) $conversation->buyer_unread + 1;
            }
            $conversation->save();

            return $message;
        });

        $this->notifyRecipient($conversation, $sender, $senderIsBuyer);

        return $message;
    }

    /**
     * Zera o contador de não-lidas do lado do ator (ele está lendo agora).
     */
    public function markRead(Conversation $conversation, User $actor): void
    {
        if ((int) $conversation->buyer_id === (int) $actor->id) {
            if ((int) $conversation->buyer_unread === 0) {
                return;
            }
            $conversation->buyer_unread = 0;
        } elseif ($this->sellerOwnerId($conversation) === (int) $actor->id) {
            if ((int) $conversation->seller_unread === 0) {
                return;
            }
            $conversation->seller_unread = 0;
        } else {
            return;
        }
        $conversation->save();
    }

    protected function notifyRecipient(Conversation $conversation, User $sender, bool $senderIsBuyer): void
    {
        $recipientId = $senderIsBuyer ? $this->sellerOwnerId($conversation) : (int) $conversation->buyer_id;
        if ($recipientId === null || $recipientId === (int) $sender->id) {
            return;
        }

        $recipient = User::query()->find($recipientId);
        if ($recipient === null) {
            return;
        }

        $senderName = (string) ($sender->display_name ?? $sender->username ?? '');
        $this->notifications->sync(
            new NewMessageBlueprint($recipient, $conversation, $senderName),
            [$recipient],
        );
    }

    protected function sellerOwnerId(Conversation $conversation): ?int
    {
        $seller = Seller::query()->find((int) $conversation->seller_id);

        return $seller !== null ? (int) $seller->user_id : null;
    }
}
