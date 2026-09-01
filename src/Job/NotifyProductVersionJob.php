<?php

namespace Ramon\Marketplace\Job;

use Flarum\Notification\NotificationSyncer;
use Flarum\User\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Notification\ProductVersionBlueprint;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Subscription;

/**
 * Notifica os compradores de um produto de que ele ganhou uma versão nova.
 * Destinatários: quem tem o item num pedido pago + assinantes ativos/grace.
 * Roda na fila (§50) — a lista pode ser grande. Só IDs em getData (§19).
 */
class NotifyProductVersionJob implements ShouldQueue
{
    use Queueable, InteractsWithQueue, SerializesModels;

    public int $tries = 1;
    public int $timeout = 300;

    public function __construct(
        public int $productId,
        public string $version,
    ) {}

    public function handle(NotificationSyncer $notifications, LoggerInterface $logger): void
    {
        $product = Product::query()->find($this->productId);
        if ($product === null) {
            return;
        }

        $name = (string) $product->name;

        // Um SELECT para todos os destinatários (era 1 por id): a lista cresce
        // com as vendas do produto e a fila `sync` roda isto dentro do request.
        $recipientIds = $this->recipientIds();
        $users = $recipientIds ? User::query()->findMany($recipientIds)->keyBy('id') : collect();

        $sent = 0;
        foreach ($recipientIds as $id) {
            $user = $users->get($id);
            if ($user === null) {
                continue;
            }
            $notifications->sync(
                new ProductVersionBlueprint($user, $this->productId, $name, $this->version),
                [$user]
            );
            $sent++;
        }

        $logger->info('[marketplace] product version notified', [
            'product_id' => $this->productId,
            'version'    => $this->version,
            'recipients' => $sent,
        ]);
    }

    /**
     * IDs distintos de usuários com direito ao produto: compradores (item em
     * pedido pago) + assinantes ativos/grace. Guests (user_id nulo) fora.
     *
     * @return list<int>
     */
    protected function recipientIds(): array
    {
        $orderIds = OrderItem::query()->where('product_id', $this->productId)->pluck('order_id');

        $buyerIds = Order::query()
            ->whereIn('id', $orderIds)
            ->where('payment_status', 'paid')
            ->whereNotNull('user_id')
            ->pluck('user_id');

        $subIds = Subscription::query()
            ->where('product_id', $this->productId)
            ->whereIn('status', array_merge(Subscription::ACTIVE_STATUSES, Subscription::GRACE_STATUSES))
            ->pluck('user_id');

        $ids = [];
        foreach ($buyerIds->merge($subIds) as $raw) {
            $id = (int) $raw;
            if ($id > 0) {
                $ids[$id] = true;
            }
        }

        return array_keys($ids);
    }
}
