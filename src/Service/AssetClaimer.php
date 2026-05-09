<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Illuminate\Database\ConnectionInterface;
use Illuminate\Database\QueryException;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;

/**
 * Reserva 1+ assets do pool pra um order_item recém-pago. Atômico via:
 *   1) UNIQUE INDEX em claimed_by_order_item_id (constraint do banco)
 *   2) UPDATE em uma única statement com WHERE claimed_by_order_item_id IS NULL
 *      (sem janela de read-then-update entre processos)
 *
 * Retorna o asset claimed, ou null se o pool estava vazio. Idempotente:
 * chamadas repetidas com o mesmo order_item devolvem o mesmo asset.
 */
class AssetClaimer
{
    public function __construct(
        protected ConnectionInterface $db,
        protected LoggerInterface $logger,
    ) {}

    public function claimForOrderItem(OrderItem $item): ?DigitalAsset
    {
        // 1) Idempotência rápida — se já tem asset reservado, devolve.
        $existing = DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
        if ($existing) return $existing;

        $now = Carbon::now();
        $driver = $this->db->getDriverName();

        try {
            return $this->db->transaction(function () use ($item, $now, $driver) {
                // Token magic-link único pra esse claim. 32 bytes random hex
                // = 64 chars. Inadivinhável + URL-safe (só [a-f0-9]).
                $token = bin2hex(random_bytes(32));

                if ($driver === 'mysql' || $driver === 'mariadb' || $driver === 'sqlite') {
                    // Atômico: o UPDATE só aceita 1 linha (LIMIT 1) cujo
                    // claim ainda é NULL. Race entre dois processos: cada
                    // um pega uma linha distinta (LIMIT 1 = FOR UPDATE
                    // implícito por MVCC). Dois UPDATEs com mesmo target
                    // order_item_id violam o UNIQUE INDEX e o segundo
                    // explode com QueryException duplicate key.
                    $affected = $this->db->update(
                        'UPDATE marketplace_digital_assets
                            SET claimed_by_order_item_id = ?, claimed_at = ?, download_token = ?, updated_at = ?
                          WHERE product_id = ?
                            AND claimed_by_order_item_id IS NULL
                          ORDER BY id ASC
                          LIMIT 1',
                        [$item->id, $now, $token, $now, $item->product_id]
                    );
                } else {
                    // Postgres / outros — pega 1 com FOR UPDATE SKIP LOCKED
                    $row = $this->db->selectOne(
                        'SELECT id FROM marketplace_digital_assets
                          WHERE product_id = ? AND claimed_by_order_item_id IS NULL
                          ORDER BY id ASC
                          LIMIT 1
                          FOR UPDATE SKIP LOCKED',
                        [$item->product_id]
                    );
                    if (! $row) return null;
                    $affected = $this->db->update(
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
            // Duplicate key (1062 MySQL / 23000 SQLSTATE) = outro processo
            // já reservou um asset pra esse order_item. Re-fetch e devolve
            // o que existe. Idempotência mantida.
            if ($this->isDuplicateKey($e)) {
                $this->logger->info('[marketplace] duplicate claim collapsed by unique constraint', [
                    'order_item_id' => $item->id,
                ]);
                return DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
            }
            throw $e;
        }
    }

    /**
     * Reserva 1 asset por unidade de quantity em cada item unique_per_buyer.
     * Devolve quantos itens (linhas de pedido) ficaram SEM asset por pool
     * vazio — o caller (webhook) usa esse retorno pra disparar refund/email.
     *
     * Estratégia: pra item com quantity=N, a gente claim N vezes via items
     * "virtuais" (chama claimForOrderItem com IDs sintéticos? não — tem que
     * ser order_item real). Solução: já dividimos em N order_items
     * separados no checkout, então aqui é sempre 1:1.
     *
     * Retorno: array { successes: int, failures: OrderItem[] }
     */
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

    /**
     * Libera o asset reservado pra esse order_item — usado em refund/cancel
     * pra devolver o ingresso ao pool. NÃO apaga o arquivo (admin pode
     * querer auditar). Só zera os campos de claim.
     */
    public function releaseForOrderItem(OrderItem $item): bool
    {
        $asset = DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
        if (! $asset) return false;
        $asset->claimed_by_order_item_id = null;
        $asset->claimed_at = null;
        // Invalida o magic-link antigo — quem ainda tiver salvo o QR não
        // consegue mais baixar (post-refund o ingresso foi revogado).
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
