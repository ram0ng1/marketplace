<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Seller;

/**
 * Export fiscal/contábil das vendas do vendedor em CSV — uma linha por item de
 * pedido pago, com bruto, comissão e líquido (repasse). Escopado ao seller_id do
 * ator; período opcional via ?from=YYYY-MM-DD&to=YYYY-MM-DD. BOM UTF-8 para o
 * Excel abrir com acentos corretos.
 */
class SellerSalesExportController implements RequestHandlerInterface
{
    protected const MAX_ROWS = 50000;

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            throw new RouteNotFoundException();
        }

        $params = $request->getQueryParams();
        $from = $this->parseDate($params['from'] ?? null);
        $to = $this->parseDate($params['to'] ?? null);

        $query = OrderItem::query()
            ->join('marketplace_orders as o', 'o.id', '=', 'marketplace_order_items.order_id')
            ->where('marketplace_order_items.seller_id', (int) $seller->id)
            ->where('o.payment_status', 'paid');

        if ($from !== null) {
            $query->where('o.created_at', '>=', $from->startOfDay());
        }
        if ($to !== null) {
            $query->where('o.created_at', '<=', $to->endOfDay());
        }

        $rows = $query
            ->orderByDesc('o.created_at')
            ->limit(self::MAX_ROWS)
            ->get([
                'o.reference as reference',
                'o.created_at as order_date',
                'o.currency as currency',
                'marketplace_order_items.product_name as product_name',
                'marketplace_order_items.quantity as quantity',
                'marketplace_order_items.price as price',
                'marketplace_order_items.application_fee_amount as fee',
                'marketplace_order_items.seller_amount as net',
            ]);

        $handle = fopen('php://temp', 'w+');
        if ($handle === false) {
            throw new \RuntimeException('não foi possível abrir o buffer do CSV');
        }

        fputcsv($handle, ['data', 'pedido', 'produto', 'qtd', 'preco_unit', 'bruto', 'comissao', 'liquido', 'moeda']);
        foreach ($rows as $row) {
            $qty = (int) $row->quantity;
            $price = (float) $row->price;
            fputcsv($handle, [
                self::csvSafe((string) $row->order_date),
                self::csvSafe((string) $row->reference),
                self::csvSafe((string) $row->product_name),
                $qty,
                number_format($price, 2, '.', ''),
                number_format($price * $qty, 2, '.', ''),
                number_format((float) $row->fee, 2, '.', ''),
                number_format((float) $row->net, 2, '.', ''),
                self::csvSafe((string) $row->currency),
            ]);
        }
        rewind($handle);
        $csv = (string) stream_get_contents($handle);
        fclose($handle);

        $filename = 'vendas-' . Carbon::now()->format('Y-m-d') . '.csv';

        $body = new Stream('php://temp', 'wb+');
        $body->write("\xEF\xBB\xBF" . $csv);
        $body->rewind();

        return new Response($body, 200, [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Cache-Control'       => 'private, no-store',
        ]);
    }

    /**
     * Neutraliza injeção de fórmula: uma célula começando com = + - @ (ou tab/CR)
     * vira fórmula quando o CSV é aberto no Excel/Sheets. O nome do produto é
     * controlado pelo vendedor; prefixamos com aspa simples para forçar texto.
     */
    protected static function csvSafe(string $value): string
    {
        if ($value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'" . $value;
        }
        return $value;
    }

    protected function parseDate(mixed $value): ?Carbon
    {
        if (! is_string($value) || $value === '') {
            return null;
        }
        try {
            return Carbon::createFromFormat('Y-m-d', $value) ?: null;
        } catch (\Throwable) {
            return null;
        }
    }
}
