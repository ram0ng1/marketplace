<?php

namespace Ramon\Marketplace\Service\Product;

use Carbon\Carbon;
use Illuminate\Database\ConnectionInterface;

/**
 * Materializa a pontuação "em alta" de cada produto na coluna
 * `marketplace_products.trending_score` (vendas pagas na janela recente).
 *
 * Antes a listagem ordenava por uma subquery correlacionada avaliada por linha
 * (§38); agora a ordenação lê a coluna indexada e o custo do agregado fica num
 * único GROUP BY executado pelo comando agendado (marketplace:refresh-trending)
 * e pelo backfill da migração. Só produtos cujo valor mudou são escritos.
 *
 * Recebe a conexão diretamente (não o container) para poder rodar dentro de
 * uma migração via `$schema->getConnection()`.
 */
class TrendingScoreRefresher
{
    public const WINDOW_DAYS = 30;

    public function __construct(protected ConnectionInterface $db) {}

    /**
     * @return int Quantidade de produtos cuja pontuação foi alterada.
     */
    public function refresh(int $windowDays = self::WINDOW_DAYS): int
    {
        $cutoff = Carbon::now()->subDays($windowDays)->toDateTimeString();

        $counts = $this->db->table('marketplace_order_items as oi')
            ->join('marketplace_orders as mo', 'mo.id', '=', 'oi.order_id')
            ->where('mo.payment_status', 'paid')
            ->where('oi.created_at', '>=', $cutoff)
            ->whereNotNull('oi.product_id')
            ->groupBy('oi.product_id')
            ->selectRaw('oi.product_id as product_id, count(*) as sales')
            ->pluck('sales', 'product_id');

        $changed = 0;

        $reset = $this->db->table('marketplace_products')->where('trending_score', '>', 0);
        if ($counts->isNotEmpty()) {
            $reset->whereNotIn('id', $counts->keys()->all());
        }
        $changed += $reset->update(['trending_score' => 0]);

        foreach ($counts as $productId => $sales) {
            $changed += $this->db->table('marketplace_products')
                ->where('id', (int) $productId)
                ->where('trending_score', '!=', (int) $sales)
                ->update(['trending_score' => (int) $sales]);
        }

        return $changed;
    }
}
