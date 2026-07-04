<?php

namespace Ramon\Marketplace\Notification;

use Flarum\Database\AbstractModel;
use Flarum\Notification\AlertableInterface;
use Flarum\Notification\Blueprint\BlueprintInterface;
use Flarum\User\User;
use Ramon\Marketplace\Conversation;

/**
 * Avisa o destinatário de que recebeu uma nova mensagem no chat de suporte
 * comprador-vendedor.
 *
 * O subject é o PRÓPRIO destinatário (User, serializável) — Conversation não
 * tem ApiResource (§46). O id da conversa e o nome de quem enviou vão em
 * getData() para o frontend montar o link /my/messages/{id}.
 */
class NewMessageBlueprint implements BlueprintInterface, AlertableInterface
{
    public function __construct(
        public User $recipient,
        public Conversation $conversation,
        public string $senderName,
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
     * @return array{conversation_id: int, sender_name: string}
     */
    public function getData(): mixed
    {
        return [
            'conversation_id' => (int) $this->conversation->id,
            'sender_name'     => $this->senderName,
        ];
    }

    public static function getType(): string
    {
        return 'marketplaceMessage';
    }

    public static function getSubjectModel(): string
    {
        return User::class;
    }
}
