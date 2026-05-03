<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Subscription;

class ShowProductController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected ProductOwnership $ownership,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $id     = (int) ($q['id']     ?? 0);
        $vendor = trim((string) ($q['vendor'] ?? ''));
        $name   = trim((string) ($q['name']   ?? ''));
        $slug   = trim((string) ($q['slug']   ?? ''));

        $query = Product::with(['category', 'reviews.user', 'digital'])
            ->where('active', true);

        if ($vendor !== '' && $name !== '') {
            $product = $query->where('package_name', $vendor . '/' . $name)->first();
        } elseif ($slug !== '') {
            $product = $query->where('slug', $slug)->first();
        } else {
            $product = $query->find($id);
        }

        if (! $product) {
            throw new RouteNotFoundException();
        }

        // Toggles de feature: admin pode esconder cada tipo da loja pública.
        // Pool/Composer = subtipos de digital com toggles próprios.
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');

        if ($product->type === 'physical' && ! $physicalEnabled) {
            throw new RouteNotFoundException();
        }
        if ($product->type === 'digital') {
            $isPool     = (bool) $product->unique_per_buyer;
            $isComposer = ! $isPool && ! empty($product->package_name);
            if ($isPool && ! $poolEnabled) throw new RouteNotFoundException();
            if ($isComposer && ! $composerEnabled) throw new RouteNotFoundException();
            if (! $isPool && ! $isComposer && ! $digitalEnabled) throw new RouteNotFoundException();
        }

        // Visibilidade: produto privado retorna 404 a quem não tem acesso.
        // 404 (não 403) por design — não vazamos a existência do produto.
        $actor = RequestUtil::getActor($request);
        if (! $this->ownership->canView($actor, $product)) {
            throw new RouteNotFoundException();
        }

        $product->increment('views');

        // Detecta se o usuário logado já tem este produto.
        //  - Assinatura: `already_subscribed=true` se existe Subscription ativa/grace
        //  - One-time: `already_owned=true` se existe OrderItem pago e não-reembolsado
        // O front só precisa saber SE o usuário já tem o produto, não a chave.
        // A chave fica disponível em /my/orders/{id} e /my/subscriptions
        // (endpoints que reverificam ownership). Não vazamos aqui pra evitar
        // que XSS em qualquer outro contexto consiga ler a license_key do
        // payload deste endpoint público.
        // Junto do flag, retornamos o ID do pedido/assinatura para o front
        // poder linkar direto pra /my/orders/{id} ou /my/subscriptions.
        // Os endpoints de detalhe revalidam ownership (actor.id == user_id),
        // então expor o ID aqui não vaza acesso — só economiza um clique.
        $alreadySubscribed       = false;
        $subscriptionCancelling  = false; // true se a sub ainda vigente está com cancelamento agendado
        $subscriptionPeriodEnd   = null;  // ISO8601 do current_period_end pra exibir na mensagem
        $alreadyOwned            = false;
        $existingOrderId         = null;
        $existingSubscriptionId  = null;

        if (! $actor->isGuest()) {
            if ($product->isSubscription()) {
                $sub = Subscription::query()
                    ->where('user_id', $actor->id)
                    ->where('product_id', $product->id)
                    ->whereNull('license_revoked_at')
                    ->whereIn('status', [
                        ...Subscription::ACTIVE_STATUSES,
                        ...Subscription::GRACE_STATUSES,
                    ])
                    ->latest('id')
                    ->first();
                if ($sub) {
                    $alreadySubscribed       = true;
                    $existingSubscriptionId  = $sub->id;
                    $subscriptionCancelling  = (bool) $sub->cancel_at_period_end;
                    $subscriptionPeriodEnd   = $sub->current_period_end?->toIso8601String();
                }
            } else {
                $item = OrderItem::query()
                    ->where('product_id', $product->id)
                    ->whereHas('order', fn ($q) => $q
                        ->where('user_id', $actor->id)
                        ->where('payment_status', 'paid')
                        ->whereNotIn('status', ['Cancelled', 'Refunded']))
                    ->whereNull('license_revoked_at')
                    // Exclui items cuja Subscription correspondente foi
                    // cancelada via /admin → Subscriptions (caminho que não
                    // toca em Order.status). Sem isso, o badge "já possui"
                    // continuava aparecendo mesmo com sub cancelled.
                    ->whereDoesntHave('order.subscriptions', fn ($s) => $s
                        ->where('product_id', $product->id)
                        ->where('status', 'cancelled'))
                    ->latest('id')
                    ->first();
                if ($item) {
                    $alreadyOwned    = true;
                    $existingOrderId = $item->order_id;
                }
            }
        }

        return new JsonResponse(['data' => [
            'id'            => $product->id,
            'name'          => $product->name,
            'slug'          => $product->slug,
            'package_name'  => $product->package_name,
            'price'         => (float) $product->price,
            'shipping_cost' => (float) $product->shipping_cost,
            'stock'         => $product->stock,
            'type'          => $product->type,
            'image'         => $product->image,
            'screenshots'   => is_array($product->screenshots) ? $product->screenshots : [],
            'description'   => $product->description,
            'features'      => $product->features,
            'category'      => $product->category ? [
                'id'   => $product->category->id,
                'name' => $product->category->name,
                'slug' => $product->category->slug,
                'type' => $product->category->type,
            ] : null,
            'rating'         => round($product->averageRating(), 2),
            'reviews_count'  => $product->reviews()->where('approved', true)->count(),
            'is_open_source' => (bool) $product->is_open_source,
            'billing_cycle'  => $product->billing_cycle ?? 'one_time',
            'price_yearly'   => $product->hasDualBilling() ? (float) $product->price_yearly : null,
            'has_dual_billing' => $product->hasDualBilling(),
            'visibility'     => $product->visibility,
            'unique_per_buyer' => (bool) $product->unique_per_buyer,
            'pool_available'   => $product->isUniquePerBuyer() ? $product->availableAssetsCount() : null,
            'has_download'   => (bool) $product->digital,
            'download_limit' => $product->digital?->download_limit ?? 0,
            'version'        => $product->digital?->version,
            'changelog'      => $product->digital?->changelog,
            'version_updated_at' => $product->digital?->version_updated_at?->toIso8601String(),
            'already_subscribed'       => $alreadySubscribed,
            'subscription_cancelling'  => $subscriptionCancelling,
            'subscription_period_end'  => $subscriptionPeriodEnd,
            'already_owned'            => $alreadyOwned,
            'existing_order_id'        => $existingOrderId,
            'existing_subscription_id' => $existingSubscriptionId,
        ]]);
    }
}
