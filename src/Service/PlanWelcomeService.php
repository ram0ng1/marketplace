<?php

namespace Ramon\Marketplace\Service;

use Flarum\Discussion\Discussion;
use Flarum\Group\Group;
use Flarum\Post\CommentPost;
use Flarum\User\User;
use Illuminate\Contracts\Container\Container;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;

/**
 * Automações de boas-vindas disparadas na ATIVAÇÃO de um plano (transição
 * "ganhou o plano"): cria uma discussão pública de boas-vindas e/ou envia uma
 * mensagem privada (DM via fof/byobu) ao assinante.
 *
 * Tudo é best-effort (§43): cada automação roda em try/catch próprio com log; uma
 * falha aqui NUNCA pode abortar a reconciliação de grupos nem o fulfillment. As
 * integrações opcionais (flarum/tags, fof/byobu) são detectadas por class_exists
 * e ficam inertes quando ausentes — as classes dessas extensões são referenciadas
 * só por nome (string) para o PHPStan não exigir o vendor delas.
 *
 * Ator (§20): tudo é autorado pelo administrador de menor id (nunca guest). Os
 * tokens livres {plano}/{usuario} são trocados por str_replace literal — sem
 * translator em texto livre (§22).
 */
class PlanWelcomeService
{
    private const BYOBU_CREATED_EVENT = 'FoF\\Byobu\\Events\\Created';

    private const BYOBU_SCREENER = 'FoF\\Byobu\\Discussion\\Screener';

    private const TAGS_TAG = 'Flarum\\Tags\\Tag';

    public function __construct(
        protected LoggerInterface $logger,
        protected Container $container,
    ) {}

    /**
     * Roda as automações de boas-vindas para o usuário que acabou de ganhar o
     * plano. Cada uma é independente e best-effort.
     */
    public function onActivated(Product $plan, User $user): void
    {
        $this->createWelcomeDiscussion($plan, $user);
        $this->sendWelcomeDm($plan, $user);
    }

    /**
     * Cria uma discussão pública de boas-vindas autorada pelo admin. Quando
     * flarum/tags está ativo, anexa a tag configurada como tag primária — e se
     * nenhuma tag válida estiver configurada, PULA (uma discussão sem tag seria
     * rejeitada pela validação do tags). Tudo numa única transação (§62).
     */
    protected function createWelcomeDiscussion(Product $plan, User $user): void
    {
        if (! (bool) $plan->getAttribute('plan_welcome_discussion')) {
            return;
        }

        $title = trim((string) $plan->getAttribute('plan_welcome_title'));
        if ($title === '') {
            return;
        }

        $body = $this->applyTokens((string) $plan->getAttribute('plan_welcome_body'), $plan, $user);
        if (trim($body) === '') {
            return;
        }

        try {
            $admin = $this->resolveAdmin();
            if ($admin === null) {
                $this->logger->warning('[marketplace] welcome discussion skipped: nenhum administrador encontrado', [
                    'plan_id' => $plan->id,
                ]);

                return;
            }

            $tagId = $this->resolveWelcomeTagId($plan);
            // tags ativo mas sem tag válida configurada: pula em vez de criar uma
            // discussão sem tag que a validação do tags rejeitaria.
            if ($this->tagsEnabled() && $tagId === null) {
                $this->logger->info('[marketplace] welcome discussion skipped: tags ativo mas plano sem tag válida', [
                    'plan_id' => $plan->id,
                ]);

                return;
            }

            Discussion::query()->getConnection()->transaction(function () use ($title, $body, $admin, $tagId) {
                $discussion = Discussion::start($title, $admin);
                $discussion->save();

                $post = new CommentPost();
                $post->discussion_id = $discussion->id;
                $post->user_id = $admin->id;
                $post->type = CommentPost::$type;
                $post->content = $body;
                $post->save();

                $discussion->setFirstPost($post);
                $discussion->setLastPost($post);
                $discussion->refreshCommentCount();
                $discussion->save();

                if ($tagId !== null) {
                    // Escreve direto no pivot discussion_tag (a relação tags() é
                    // adicionada dinamicamente pela extensão e nem sempre existe
                    // em tempo de análise). Uma só linha = a tag primária.
                    $discussion->getConnection()->table('discussion_tag')->insert([
                        'discussion_id' => $discussion->id,
                        'tag_id'        => $tagId,
                    ]);
                }
            });
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] welcome discussion failed: '.$e->getMessage(), [
                'plan_id' => $plan->id,
                'user_id' => $user->id,
            ]);
        }
    }

    /**
     * Envia uma mensagem privada (byobu) de boas-vindas do admin para o
     * assinante. No-op quando o corpo está vazio ou o fof/byobu não está
     * instalado. Anexa o destinatário ao pivot `recipients` e dispara o evento
     * Created do byobu para enfileirar as notificações.
     */
    protected function sendWelcomeDm(Product $plan, User $user): void
    {
        $raw = (string) $plan->getAttribute('plan_welcome_dm');
        if (trim($raw) === '') {
            return;
        }
        if (! class_exists(self::BYOBU_CREATED_EVENT) || ! class_exists(self::BYOBU_SCREENER)) {
            return;
        }

        $body = $this->applyTokens($raw, $plan, $user);
        if (trim($body) === '') {
            return;
        }

        try {
            $admin = $this->resolveAdmin();
            if ($admin === null || (int) $admin->id === (int) $user->id) {
                return;
            }

            // Título curto = nome do plano (privado, só entre admin e assinante).
            $title = (string) $plan->name;

            Discussion::query()->getConnection()->transaction(function () use ($title, $body, $admin, $user) {
                $discussion = Discussion::start($title, $admin);
                $discussion->is_private = true;
                $discussion->save();

                $post = new CommentPost();
                $post->discussion_id = $discussion->id;
                $post->user_id = $admin->id;
                $post->type = CommentPost::$type;
                $post->content = $body;
                $post->save();

                $discussion->setFirstPost($post);
                $discussion->setLastPost($post);
                $discussion->refreshCommentCount();
                $discussion->save();

                // Anexa admin + assinante ao pivot `recipients` do byobu (escrita
                // direta; a relação recipientUsers() é adicionada dinamicamente
                // pela extensão e nem sempre existe em tempo de análise).
                // removed_at null = recipiente ativo.
                $now = \Carbon\Carbon::now();
                $discussion->getConnection()->table('recipients')->insert([
                    ['discussion_id' => $discussion->id, 'user_id' => (int) $admin->id, 'created_at' => $now, 'updated_at' => $now, 'removed_at' => null],
                    ['discussion_id' => $discussion->id, 'user_id' => (int) $user->id, 'created_at' => $now, 'updated_at' => $now, 'removed_at' => null],
                ]);

                // Monta o Screener do byobu (users = destinatários, groups vazio)
                // e dispara o evento Created para enfileirar as notificações.
                $screenerClass = self::BYOBU_SCREENER;
                $screener = new $screenerClass();
                /** @var \Illuminate\Database\Eloquent\Collection<int, User> $recipients */
                $recipients = new \Illuminate\Database\Eloquent\Collection([$admin, $user]);
                $screener->users = $recipients;
                $screener->groups = new \Illuminate\Database\Eloquent\Collection();
                $screener->currentUsers = new \Illuminate\Database\Eloquent\Collection();
                $screener->currentGroups = new \Illuminate\Database\Eloquent\Collection();

                $eventClass = self::BYOBU_CREATED_EVENT;
                $this->container->make('events')->dispatch(new $eventClass($discussion, $screener, $admin));
            });
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] welcome DM failed: '.$e->getMessage(), [
                'plan_id' => $plan->id,
                'user_id' => $user->id,
            ]);
        }
    }

    /**
     * Administrador de menor id como ator de tudo (§20). Null se não houver
     * nenhum admin (instalação degenerada).
     */
    protected function resolveAdmin(): ?User
    {
        // O builder do modelo perde o tipo na reflexão do core (sem stubs do
        // flarum/phpstan), então o ->first() é tipado como stdClass — falso
        // positivo congelado no baseline, igual aos demais comandos/serviços.
        return User::query()
            ->whereHas('groups', fn ($q) => $q->where('group_id', Group::ADMINISTRATOR_ID))
            ->orderBy('id')
            ->first();
    }

    /** Indica se a extensão flarum/tags está instalada. */
    protected function tagsEnabled(): bool
    {
        return class_exists(self::TAGS_TAG);
    }

    /**
     * Id da tag de boas-vindas se o tags estiver ativo, a tag estiver
     * configurada e existir; senão null.
     */
    protected function resolveWelcomeTagId(Product $plan): ?int
    {
        if (! $this->tagsEnabled()) {
            return null;
        }
        $tagId = (int) $plan->getAttribute('plan_welcome_tag_id');
        if ($tagId <= 0) {
            return null;
        }

        // Checa a existência direto na tabela `tags` (sem depender do modelo da
        // extensão, que pode não estar carregado em tempo de análise).
        $exists = Discussion::query()->getConnection()
            ->table('tags')
            ->where('id', $tagId)
            ->exists();

        return $exists ? $tagId : null;
    }

    /**
     * Troca literal dos tokens admin-authored {plano} e {usuario} (§22): sem
     * translator em texto livre.
     */
    protected function applyTokens(string $text, Product $plan, User $user): string
    {
        return str_replace(
            ['{plano}', '{usuario}'],
            [(string) $plan->name, (string) ($user->display_name ?? $user->username ?? '')],
            $text,
        );
    }
}
