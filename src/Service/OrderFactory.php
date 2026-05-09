<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\User\User;
use Illuminate\Database\ConnectionInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductInvite;

/**
 * Materializa "grant orders" — pedidos $0 de cortesia criados quando
 * um invite link é claimed ou um admin libera acesso direto a um produto
 * privado.
 *
 * Por que reusar Order/OrderItem em vez de uma tabela própria de grants?
 *  - O pipeline Composer (packages.json, /composer/download, /license/check)
 *    já filtra por OrderItem pago + license_key. Reusando, a feature inteira
 *    "funciona de graça" sem mexer em nenhum desses endpoints.
 *  - /my/orders, /my/packages, refund, revogação por admin, e-mails: tudo
 *    já contempla orders. Grant order vira só um caso a mais.
 *
 * Idempotência: se o user já tem ordem ativa pra este produto, devolve a
 * existente sem criar duplicata e sem incrementar invite.used_count. O
 * caller é responsável por gravar o invite na transação (lock + check).
 */
class OrderFactory
{
    public function __construct(protected ConnectionInterface $db) {}

    /**
     * Cria (ou recupera) o grant order pra (user, product). Quando $invite
     * está presente, o invite_id é gravado pra audit e o caller fica
     * responsável por atualizar used_count dentro da mesma transação que
     * envolve a chamada deste método.
     *
     * $trialDays > 0 marca o OrderItem com expires_at futuro: o Sync-
     * LicensesCommand vai revogar a licença automaticamente no vencimento.
     * O Order em si fica "paid" indefinidamente (histórico não some).
     *
     * Retorna ['order' => Order, 'created' => bool, 'duplicate' => bool].
     *  - duplicate=true significa que o order já existia: NÃO mexer em
     *    invite.used_count (resolvido idempotente).
     */
    public function createGrantOrder(
        User $user,
        Product $product,
        ?ProductInvite $invite = null,
        ?int $grantedByUserId = null,
        int $trialDays = 0,
    ): array {
        // Reusa ordem ativa se existir — clique duplo no botão "Aceitar",
        // mesmo invite reclamado por ferramenta paralela, refresh acidental,
        // tudo cai aqui em vez de duplicar acesso.
        $existing = $this->findActiveOrder($user, $product);
        if ($existing) {
            return ['order' => $existing, 'created' => false, 'duplicate' => true];
        }

        $now = Carbon::now();
        $isComposerOrDigitalWithLicense = $product->isDigital() && $product->package_name && ! $product->isSubscription();
        $expiresAt = $trialDays > 0 ? $now->copy()->addDays($trialDays) : null;

        $note = match (true) {
            $grantedByUserId !== null && $trialDays > 0 =>
                sprintf('Trial de %d dias concedido pelo admin user_id=%d', $trialDays, $grantedByUserId),
            $grantedByUserId !== null =>
                sprintf('Acesso de cortesia concedido pelo admin user_id=%d', $grantedByUserId),
            $invite !== null && $trialDays > 0 =>
                sprintf('Trial de %d dias via invite #%d', $trialDays, $invite->id),
            $invite !== null =>
                sprintf('Reclamado via invite #%d', $invite->id),
            default => null,
        };

        $order = Order::create([
            'user_id'        => $user->id,
            'reference'      => Order::generateReference(),
            'full_name'      => $user->display_name ?? $user->username,
            'email'          => $user->email,
            'currency'       => 'BRL',
            'subtotal'       => 0,
            'shipping_cost'  => 0,
            'discount_total' => 0,
            'total'          => 0,
            'invite_id'      => $invite?->id,
            'payment_method' => 'grant',
            'payment_status' => 'pending', // setado pra 'paid' abaixo pra disparar observer com state limpo
            'status'         => 'Pending',
            'notes'          => $note,
        ]);

        OrderItem::create([
            'order_id'       => $order->id,
            'product_id'     => $product->id,
            'product_name'   => $product->name,
            'product_type'   => $product->type,
            'quantity'       => 1,
            'price'          => 0,
            'download_count' => 0,
            'download_limit' => $product->isDigital()
                ? (int) ($product->digital?->download_limit ?? 5)
                : 0,
            'license_key'    => $isComposerOrDigitalWithLicense
                ? OrderItem::generateLicenseKey()
                : null,
            'expires_at'     => $expiresAt,
        ]);

        // Vira "paid" — dispara OrderObserver::saved que cria Subscription
        // (se recorrente), welcome email, etc. Para Composer one-time, o
        // observer é no-op nos itens relevantes além do log.
        $order->payment_status = 'paid';
        $order->status         = $product->isPhysical() ? 'Processing' : 'Delivered';
        $order->paid_at        = $now;
        $order->delivered_at   = $product->isPhysical() ? null : $now;
        $order->save();

        return ['order' => $order->fresh(), 'created' => true, 'duplicate' => false];
    }

    /**
     * Busca uma ordem ativa do user pra este produto (qualquer uma — paga,
     * não-cancelled/refunded, license não-revogada). Cobre Subscription E
     * one-time. Reutiliza a mesma lógica do ProductOwnership mas com
     * shape diferente (precisamos do Order, não só do bool).
     */
    public function findActiveOrder(User $user, Product $product): ?Order
    {
        $item = OrderItem::query()
            ->where('product_id', $product->id)
            ->whereNull('license_revoked_at')
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $user->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->latest('id')
            ->first();
        return $item?->order;
    }
}
