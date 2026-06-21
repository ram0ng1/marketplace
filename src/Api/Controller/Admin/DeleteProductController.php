<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Database\ConnectionInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

/**
 * Remoção de produto/plano com dois modos:
 *
 *  - **Arquivar** (padrão, `?hard` ausente/false): marca `active=false` e mantém
 *    a row. Preserva o histórico de compras (`order_items`, `subscriptions`).
 *    Devolve `{archived:true, hard_deleted:false}`.
 *  - **Apagar de verdade** (`?hard=1`): remove a row do banco. As tabelas-filhas
 *    de catálogo (digital, reviews, cart_items, versions, bundles, assets,
 *    invites, grants, campos de ativação manual) têm FK `onDelete cascade` e
 *    somem junto. Mas `order_items` e `subscriptions` são RESTRICT: se houver
 *    compra/assinatura referenciando o produto, o hard-delete orfanaria o
 *    histórico — então caímos para arquivar e devolvemos
 *    `{hard_deleted:false, archived:true, reason:'has_purchases'}`.
 */
class DeleteProductController extends AbstractAdminController
{
    public function __construct(
        protected ConnectionInterface $db,
        protected StripeCheckout $stripe,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::query()->find($id);
        if (! $product) throw new RouteNotFoundException();

        $hard = filter_var($request->getQueryParams()['hard'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if (! $hard) {
            return $this->archive($product);
        }

        // Hard-delete só é seguro sem histórico de compra (FK RESTRICT em
        // order_items/subscriptions). Com compras, arquiva pra não orfanar.
        $hasPurchases = OrderItem::query()->where('product_id', $id)->exists()
            || Subscription::query()->where('product_id', $id)->exists();

        if ($hasPurchases) {
            $this->archive($product); // efeito: active=false + save
            return new JsonResponse([
                'data' => [
                    'id'           => $id,
                    'archived'     => true,
                    'hard_deleted' => false,
                    'reason'       => 'has_purchases',
                ],
            ]);
        }

        // Hard-delete real (sem compra/assinatura): arquiva o espelho no Stripe
        // (Product + Prices) antes de remover a row. Best-effort — falha de rede
        // é logada lá dentro, não bloqueia a remoção local.
        $this->stripe->archiveProduct($product);

        // Filhas com cascade somem sozinhas; delete em transação por segurança.
        $this->db->transaction(function () use ($product) {
            $product->delete();
        });

        return new JsonResponse(['data' => [
            'id'           => $id,
            'archived'     => false,
            'hard_deleted' => true,
        ]]);
    }

    protected function archive(Product $product): JsonResponse
    {
        $product->active = false;
        $product->save();
        return new JsonResponse(['data' => [
            'id'           => $product->id,
            'archived'     => true,
            'hard_deleted' => false,
        ]]);
    }
}
