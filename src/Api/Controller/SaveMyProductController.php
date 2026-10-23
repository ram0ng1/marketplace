<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Flarum\User\User;
use Illuminate\Database\QueryException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\PriceDropNotifier;
use Ramon\Marketplace\Service\Product\InvalidSellerProductException;
use Ramon\Marketplace\Service\Product\SellerProductAttributeBuilder;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Cria (POST) ou edita (PATCH /{id}) um produto do próprio vendedor. O handler
 * só orquestra: gates de acesso, tradução do corpo em atributos
 * ({@see SellerProductAttributeBuilder}) e o create/update por array (sem
 * property-assign). `seller_id`/`visibility`/`billing_cycle` são
 * server-controlled; o tipo vem de uma allowlist (§7).
 */
class SaveMyProductController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected SellerGate $gate,
        protected SellerProductAttributeBuilder $attributes,
        protected PriceDropNotifier $priceDrops,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        if (! (bool) $this->settings->get('marketplace.sellers_enabled', false)) {
            return new JsonResponse(['error' => 'sellers_disabled'], 403);
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            return new JsonResponse(['error' => 'no_store'], 422);
        }
        // Loja suspensa/pendente não executa ações de escrita de seller — mesmo
        // gate de SaveMyCouponController/SendMessageController. Sem isto, um
        // vendedor suspenso pelo admin ainda criaria/editaria produtos próprios
        // (preço, `active`, `package_name`, arquivo), retendo a capacidade.
        if (! $seller->isActive()) {
            throw new PermissionDeniedException();
        }

        $existing = $this->resolveTarget($actor, (int) ($request->getQueryParams()['id'] ?? 0));

        try {
            $attrs = $this->attributes->build((array) $request->getParsedBody(), $existing);
        } catch (InvalidSellerProductException $e) {
            return new JsonResponse(['error' => $e->errorCode()], 422);
        }

        return $existing !== null
            ? $this->update($existing, $attrs)
            : $this->create($seller, $attrs);
    }

    /**
     * Produto em edição (deve existir e pertencer ao ator) ou null na criação
     * (que exige a permissão de vender).
     */
    protected function resolveTarget(User $actor, int $productId): ?Product
    {
        if ($productId <= 0) {
            if (! $this->gate->canSell($actor)) {
                throw new PermissionDeniedException();
            }

            return null;
        }

        $existing = Product::query()->find($productId);
        if ($existing === null) {
            throw new RouteNotFoundException();
        }
        if (! $this->gate->ownsProduct($actor, $existing)) {
            throw new PermissionDeniedException();
        }

        return $existing;
    }

    /**
     * @param array<string,mixed> $attrs
     */
    protected function update(Product $existing, array $attrs): ResponseInterface
    {
        $oldPrice = (float) $existing->price;
        $existing->update($attrs);

        if (array_key_exists('price', $attrs)) {
            $this->priceDrops->notifyIfDropped((int) $existing->id, $oldPrice, (float) $attrs['price']);
        }

        return new JsonResponse(['data' => ['id' => (int) $existing->id]]);
    }

    /**
     * @param array<string,mixed> $attrs
     */
    protected function create(Seller $seller, array $attrs): ResponseInterface
    {
        $categoryId = (int) (Category::query()->min('id') ?? 0);
        if ($categoryId <= 0) {
            return new JsonResponse(['error' => 'category_required'], 422);
        }

        $attrs += [
            'seller_id'     => (int) $seller->id,
            'category_id'   => $categoryId,
            'type'          => 'digital',
            'visibility'    => 'public',
            'billing_cycle' => 'one_time',
        ];
        $attrs['active'] = $attrs['active'] ?? true;

        $product = $this->createWithSlugRetry($attrs);

        return new JsonResponse(['data' => ['id' => (int) $product->id]], 201);
    }

    /**
     * `slug` tem índice UNIQUE. O check do builder é read-then-write: sob
     * criação concorrente com o mesmo nome, duas requisições podem ver o slug
     * livre e ambas inserir, e a perdedora tomaria 500. Captura a violação de
     * unicidade e re-tenta com um sufixo aleatório fresco.
     *
     * @param array<string,mixed> $attrs
     */
    protected function createWithSlugRetry(array $attrs): Product
    {
        $slugBase = (string) $attrs['slug'];
        for ($attempt = 1; ; $attempt++) {
            try {
                return Product::query()->create($attrs);
            } catch (QueryException $e) {
                if ($attempt > 3 || ! str_contains(strtolower($e->getMessage()), 'slug')) {
                    throw $e;
                }
                $attrs['slug'] = $slugBase.'-'.substr(bin2hex(random_bytes(3)), 0, 6);
            }
        }
    }
}
