<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;

class AssetClaimer
{
    public function __construct(
        protected LoggerInterface $logger,
    ) {}

    /**
     * Conexão obtida via `DigitalAsset::query()->getConnection()` para evitar
     * injetar `ConnectionInterface` (convenção Flarum §10). O handler é o
     * mesmo que a model usa para `find/save`, portanto a transação cobre
     * corretamente os UPDATEs raw + o re-fetch via Eloquent ao final.
     *
     * Reserva concorrente do pool: MySQL (8.0+, piso do Flarum 2) e Postgres
     * usam `SELECT ... FOR UPDATE SKIP LOCKED`, que deixa cada comprador pular
     * as linhas já travadas por outro em vez de serializar na fila — throughput
     * muito maior na corrida pela última unidade. MariaDB (SKIP LOCKED só desde
     * 10.6) e SQLite (sem row-lock) caem no `UPDATE ... ORDER BY id LIMIT 1`
     * atômico, que é igualmente livre de oversell, só sem o skip.
     */
    public function claimForOrderItem(OrderItem $item): ?DigitalAsset
    {
        $existing = DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
        if ($existing) return $existing;

        $now = Carbon::now();
        $db = DigitalAsset::query()->getConnection();
        $driver = $db->getDriverName();

        try {
            return $db->transaction(function () use ($db, $item, $now, $driver) {
                $token = bin2hex(random_bytes(32));

                if ($driver === 'mariadb' || $driver === 'sqlite') {
                    $affected = $db->update(
                        'UPDATE marketplace_digital_assets
                            SET claimed_by_order_item_id = ?, claimed_at = ?, download_token = ?, updated_at = ?
                          WHERE product_id = ?
                            AND claimed_by_order_item_id IS NULL
                          ORDER BY id ASC
                          LIMIT 1',
                        [$item->id, $now, $token, $now, $item->product_id]
                    );
                } else {
                    $row = $db->selectOne(
                        'SELECT id FROM marketplace_digital_assets
                          WHERE product_id = ? AND claimed_by_order_item_id IS NULL
                          ORDER BY id ASC
                          LIMIT 1
                          FOR UPDATE SKIP LOCKED',
                        [$item->product_id]
                    );
                    if (! $row) return null;
                    $affected = $db->update(
                        'UPDATE marketplace_digital_assets
                            SET claimed_by_order_item_id = ?, claimed_at = ?, download_token = ?, updated_at = ?
                          WHERE id = ? AND claimed_by_order_item_id IS NULL',
                        [$item->id, $now, $token, $now, $row->id]
                    );
                }

                if ($affected !== 1) {
                    $this->logger->warning('[marketplace] no digital asset available to claim', [
                        'product_id'    => $item->product_id,
                        'order_item_id' => $item->id,
                    ]);
                    return null;
                }

                return DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
            });
        } catch (QueryException $e) {
            if ($this->isDuplicateKey($e)) {
                $this->logger->info('[marketplace] duplicate claim collapsed by unique constraint', [
                    'order_item_id' => $item->id,
                ]);
                return DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
            }
            throw $e;
        }
    }

    public function claimForOrder(Order $order): array
    {
        $order->loadMissing('items.product');
        $successes = 0;
        $failures  = [];
        foreach ($order->items as $item) {
            if (! $item->product || ! $item->product->isUniquePerBuyer()) continue;
            $asset = $this->claimForOrderItem($item);
            if ($asset) {
                $successes++;
            } else {
                $failures[] = $item;
            }
        }
        return ['successes' => $successes, 'failures' => $failures];
    }

    public function releaseForOrderItem(OrderItem $item): bool
    {
        $asset = DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
        if (! $asset) return false;
        $asset->claimed_by_order_item_id = null;
        $asset->claimed_at = null;
        $asset->download_token = null;
        $asset->save();
        $this->logger->info('[marketplace] digital asset released', [
            'asset_id'      => $asset->id,
            'order_item_id' => $item->id,
            'product_id'    => $asset->product_id,
        ]);
        return true;
    }

    public function releaseForOrder(Order $order): int
    {
        $order->loadMissing('items');
        $count = 0;
        foreach ($order->items as $item) {
            if ($this->releaseForOrderItem($item)) $count++;
        }
        return $count;
    }

    protected function isDuplicateKey(QueryException $e): bool
    {
        $code = (string) $e->getCode();
        $msg  = $e->getMessage();
        return $code === '23000'
            || str_contains($msg, '1062')
            || stripos($msg, 'duplicate') !== false
            || stripos($msg, 'unique constraint') !== false;
    }
}
