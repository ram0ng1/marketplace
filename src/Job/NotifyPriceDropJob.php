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

        $sent = 0;
        foreach ($rows as $row) {
            $user = User::query()->find((int) $row->user_id);
            if ($user === null) {
                continue;
            }
            $notifications->sync(
                new PriceDropBlueprint($user, $this->productId, $name, $this->oldPrice, $this->newPrice),
                [$user]
            );
            $row->alert_price = (string) $this->newPrice;
            $row->alerted_at  = Carbon::now();
            $row->save();
            $sent++;
        }

        $logger->info('[marketplace] price drop notified', [
            'product_id' => $this->productId,
            'old_price'  => $this->oldPrice,
            'new_price'  => $this->newPrice,
            'recipients' => $sent,
        ]);
    }
}
