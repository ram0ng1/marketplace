<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Flarum\Notification\NotificationSyncer;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\CartItem;
use Ramon\Marketplace\Notification\AbandonedCartBlueprint;

/**
 * Comando agendado que lembra o comprador de que deixou itens no carrinho.
 * Um "carrinho" é o conjunto de cart_items de um user_id (não há tabela pai);
 * elegível quando a última atividade passou da janela configurada E ainda não
 * foi lembrado desde então. Ao lembrar, grava `reminded_at` em todos os itens do
 * usuário — o lembrete só re-arma quando o carrinho volta a ser mexido
 * (updated_at ultrapassa reminded_at). Opt-in: desligado por default.
 *
 * Roda como guest (§20) — só notifica o próprio dono do carrinho.
 */
class NotifyAbandonedCartsCommand extends AbstractCommand
{
    private const MAX_PER_RUN = 200;

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected NotificationSyncer $notifications,
        protected LoggerInterface $logger,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:notify-abandoned-carts')
            ->setDescription('Lembra compradores que deixaram itens no carrinho (in-app + e-mail).');
    }

    protected function fire(): int
    {
        if (! (bool) $this->settings->get('marketplace.abandoned_cart_enabled', false)) {
            $this->info('Marketplace abandoned cart: desligado (marketplace.abandoned_cart_enabled).');

            return 0;
        }

        $hours = max(1, (int) $this->settings->get('marketplace.abandoned_cart_hours', 24));
        $cutoff = Carbon::now()->subHours($hours);

        $rows = CartItem::query()
            ->whereNotNull('user_id')
            ->selectRaw('user_id, COUNT(*) as item_count, MAX(updated_at) as last_activity, MAX(reminded_at) as last_reminded')
            ->groupBy('user_id')
            ->havingRaw('MAX(updated_at) < ?', [$cutoff->toDateTimeString()])
            ->orderByRaw('MAX(updated_at) asc')
            ->limit(self::MAX_PER_RUN)
            ->get();

        $sent = 0;
        $now = Carbon::now();
        foreach ($rows as $row) {
            $lastActivity = $row->last_activity !== null ? Carbon::parse((string) $row->last_activity) : null;
            $lastReminded = $row->last_reminded !== null ? Carbon::parse((string) $row->last_reminded) : null;

            if ($lastActivity === null) {
                continue;
            }
            if ($lastReminded !== null && $lastReminded->gte($lastActivity)) {
                continue;
            }

            $userId = (int) $row->user_id;
            $user = User::query()->find($userId);
            if ($user === null || $user->isGuest()) {
                continue;
            }

            try {
                $this->notifications->sync(
                    new AbandonedCartBlueprint($user, (int) $row->item_count),
                    [$user],
                );
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] abandoned cart notification failed: '.$e->getMessage(), [
                    'user_id' => $userId,
                ]);
            }

            // Grava reminded_at SEM bumpar updated_at (toBase evita o timestamp
            // do Eloquent) — senão a última atividade pareceria posterior ao
            // lembrete e a dedup abaixo re-notificaria em loop.
            CartItem::query()->where('user_id', $userId)->toBase()->update(['reminded_at' => $now->toDateTimeString()]);
            $sent++;
        }

        $msg = "Marketplace abandoned cart: sent=$sent (idle>{$hours}h, scanned=".$rows->count().')';
        $this->info($msg);
        $this->logger->info('[marketplace] '.$msg);

        return 0;
    }
}
