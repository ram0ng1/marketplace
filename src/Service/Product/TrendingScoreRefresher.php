<?php

namespace Ramon\Marketplace\Service\Product;

use Carbon\Carbon;
use Illuminate\Database\ConnectionInterface;
use Ramon\Marketplace\Product;

/**
 * Materializa a pontuação "em alta" de cada produto na coluna
 * `marketplace_products.trending_score` (vendas pagas na janela recente).
 *
 * Antes a listagem ordenava por uma subquery correlacionada avaliada por linha
 * (§38); agora a ordenação lê a coluna indexada e o custo do agregado fica num
 * único GROUP BY executado pelo comando agendado (marketplace:refresh-trending)
 * e pelo backfill da migração. Só produtos cujo valor mudou são escritos.
 *
 * Sem `ConnectionInterface` injetada (convenção Flarum §10): o caminho de
 * runtime usa a conexão da model `Product`. Só o backfill da migração passa uma
 * conexão explícita, por {@see refreshOn()}.
 */
class TrendingScoreRefresher
{
    public const WINDOW_DAYS = 30;

    /**
     * @return int Quantidade de produtos cuja pontuação foi alterada.
     */
    public function refresh(int $windowDays = self::WINDOW_DAYS): int
    {
        return self::refreshOn(Product::query()->getConnection(), $windowDays);
    }

    /**
     * Mesmo recálculo sobre uma conexão explícita. Existe para a migração, que
     * roda sobre `$schema->getConnection()` e não pode depender do container
     * nem do resolver de conexão das models. Query builder cru de propósito:
     * um update via Eloquent bumparia `updated_at` de todo produto recalculado.
     *
     * @return int Quantidade de produtos cuja pontuação foi alterada.
     */
    public static function refreshOn(ConnectionInterface $db, int $windowDays = self::WINDOW_DAYS): int
    {
        $cutoff = Carbon::now()->subDays($windowDays)->toDateTimeString();

        // Sem alias de tabela: com prefixo (ex.: `flarum_`) o Laravel prefixa o
        // alias (`flarum_oi`) mas não o que aparece em selectRaw — só colunas
        // qualificadas pelo nome real da tabela passam pela gramática.
        $counts = $db->table('marketplace_order_items')
            ->join('marketplace_orders', 'marketplace_orders.id', '=', 'marketplace_order_items.order_id')
            ->where('marketplace_orders.payment_status', 'paid')
            ->where('marketplace_order_items.created_at', '>=', $cutoff)
            ->whereNotNull('marketplace_order_items.product_id')
            ->groupBy('marketplace_order_items.product_id')
            ->select('marketplace_order_items.product_id')
            ->selectRaw('count(*) as sales')
            ->pluck('sales', 'product_id');

        $changed = 0;

        $reset = $db->table('marketplace_products')->where('trending_score', '>', 0);
        if ($counts->isNotEmpty()) {
            $reset->whereNotIn('id', $counts->keys()->all());
        }
        $changed += $reset->update(['trending_score' => 0]);

        foreach ($counts as $productId => $sales) {
            $changed += $db->table('marketplace_products')
                ->where('id', (int) $productId)
                ->where('trending_score', '!=', (int) $sales)
                ->update(['trending_score' => (int) $sales]);
        }

        return $changed;
    }
}
