<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Config;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductInvite;

/**
 * GET /marketplace/admin/products/{id}/invites
 *
 * Lista convites de um produto privado, com contadores de uso e status
 * computado (available/expired/exhausted/revoked). Admin usa pra audit
 * e pra recuperar URLs de invites perdidos.
 */
class ListProductInvitesController extends AbstractAdminController
{
    public function __construct(protected Config $config) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($productId);
        if (! $product) throw new RouteNotFoundException();

        $forumBase = rtrim((string) $this->config->url(), '/');

        $rows = ProductInvite::with('createdBy')
            ->where('product_id', $product->id)
            ->orderByDesc('id')
            ->limit(500)
            ->get()
            ->map(fn (ProductInvite $i) => $this->serialize($i, $forumBase))
            ->values();

        // Conta orders já originadas por estes invites — admin vê
        // "claimed_count" no row pra cruzar com used_count (ambos
        // devem bater; se used_count > claimed_count, alguém clicou
        // no link mas não criou o grant, ex: erro durante claim).
        $inviteIds = $rows->pluck('id')->all();
        $claimedByInvite = [];
        if (! empty($inviteIds)) {
            $claimedByInvite = Order::query()
                ->whereIn('invite_id', $inviteIds)
                ->where('payment_status', 'paid')
                ->select('invite_id')
                ->selectRaw('COUNT(*) as c')
                ->groupBy('invite_id')
                ->pluck('c', 'invite_id')
                ->all();
        }
        $rows = $rows->map(function ($r) use ($claimedByInvite) {
            $r['claimed_count'] = (int) ($claimedByInvite[$r['id']] ?? 0);
            return $r;
        });

        return new JsonResponse(['data' => $rows]);
    }

    public static function serialize(ProductInvite $i, string $forumBase): array
    {
        // O plaintext do token NÃO existe mais no DB (só hash + preview).
        // Admin que perdeu a URL precisa criar invite novo.
        return [
            'id'           => $i->id,
            'product_id'   => $i->product_id,
            // Preview pra admin reconhecer ("aBcD…WxYz"). Plaintext só é
            // devolvido NO MOMENTO da criação (CreateProductInviteController).
            'preview'      => $i->preview,
            'status'       => $i->status(),
            'max_uses'     => $i->max_uses,
            'used_count'   => $i->used_count,
            'comp'         => (bool) $i->comp,
            'trial_days'   => (int) $i->trial_days,
            'note'         => $i->note,
            'expires_at'   => $i->expires_at?->toIso8601String(),
            'revoked_at'   => $i->revoked_at?->toIso8601String(),
            'created_at'   => $i->created_at?->toIso8601String(),
            'created_by'   => $i->createdBy ? [
                'id'       => $i->createdBy->id,
                'username' => $i->createdBy->username,
            ] : null,
        ];
    }
}
