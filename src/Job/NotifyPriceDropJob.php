<?php

namespace Ramon\Marketplace\Job;

use Carbon\Carbon;
use Flarum\Notification\NotificationSyncer;
use Flarum\User\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Notification\PriceDropBlueprint;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Wishlist;

/**
 * Notifica quem tem o produto na wishlist de que o preço caiu. Só alerta linhas
 * cujo `alert_price` ainda está acima do novo preço (ou nulo) — evita
 * re-notificar a mesma queda. Grava o novo baseline por linha. Roda na fila
 * (§50); só IDs/scalars em getData (§19).
 */
class NotifyPriceDropJob implements ShouldQueue
{
    use Queueable, InteractsWithQueue, SerializesModels;

    public int $tries = 1;
    public int $timeout = 300;

    public function __construct(
        public int $productId,
        public float $oldPrice,
        public float $newPrice,
    ) {}

    public function handle(NotificationSyncer $notifications, LoggerInterface $logger): void
    {
        $product = Product::query()->find($this->productId);
        if ($product === null) {
            return;
        }

        $name = (string) $product->name;
        $rows = Wishlist::query()
            ->where('product_id', $this->productId)
            ->where(fn (Builder $q) => $q
                ->whereNull('alert_price')
                ->orWhere('alert_price', '>', $this->newPrice))
            ->get();

        // Um único SELECT para todos os destinatários: com a fila `sync` este
        // job roda dentro do request que salvou o preço, e um produto popular
        // tem a wishlist na casa das centenas (era 1 query por linha).
        $userIds = $rows->pluck('user_id')->map(fn ($id) => (int) $id)->filter()->unique()->values()->all();
        $users = $userIds ? User::query()->findMany($userIds)->keyBy('id') : collect();

        $sent = 0;
        $notifiedIds = [];
        foreach ($rows as $row) {
            $user = $users->get((int) $row->user_id);
            if ($user === null) {
                continue;
            }
            $notifications->sync(
                new PriceDropBlueprint($user, $this->productId, $name, $this->oldPrice, $this->newPrice),
                [$user]
            );
            $notifiedIds[] = (int) $row->id;
            $sent++;
        }

        // Baseline novo em UM UPDATE — todas as linhas notificadas recebem
        // exatamente os mesmos valores, então não há motivo para um save cada.
        if ($notifiedIds !== []) {
            Wishlist::query()->whereIn('id', $notifiedIds)->update([
                'alert_price' => (string) $this->newPrice,
                'alerted_at'  => Carbon::now(),
            ]);
        }

        $logger->info('[marketplace] price drop notified', [
            'product_id' => $this->productId,
            'old_price'  => $this->oldPrice,
            'new_price'  => $this->newPrice,
            'recipients' => $sent,
        ]);
    }
}
