<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Cria (POST) ou edita (PATCH /{id}) um produto DIGITAL do próprio vendedor. O
 * tipo é fixado em `digital` (reusa o download seguro); seller_id/visibility/
 * type são server-controlled (§7) — o vendedor só mexe em nome, preço,
 * descrição, imagem e ativo. O arquivo é enviado depois. Usa create/update por
 * array (sem property-assign) para não tocar a tipagem do model.
 */
class SaveMyProductController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected SellerGate $gate,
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

        $body = (array) $request->getParsedBody();
        $productId = (int) ($request->getQueryParams()['id'] ?? 0);
        $editing = $productId > 0;

        $existing = null;
        if ($editing) {
            $existing = Product::query()->find($productId);
            if ($existing === null) {
                throw new RouteNotFoundException();
            }
            if (! $this->gate->ownsProduct($actor, $existing)) {
                throw new PermissionDeniedException();
            }
        } elseif (! $this->gate->canSell($actor)) {
            throw new PermissionDeniedException();
        }

        $attrs = [];

        $hasName = array_key_exists('name', $body);
        $name = $hasName ? trim((string) $body['name']) : '';
        if ($hasName) {
            if ($name === '') {
                return new JsonResponse(['error' => 'name_required'], 422);
            }
            $attrs['name'] = mb_substr($name, 0, 200);
        } elseif (! $editing) {
            return new JsonResponse(['error' => 'name_required'], 422);
        }

        if (array_key_exists('price', $body)) {
            $attrs['price'] = max(0.0, (float) $body['price']);
        }
        if (array_key_exists('description', $body)) {
            $attrs['description'] = trim((string) $body['description']) ?: null;
        }
        if (array_key_exists('active', $body)) {
            $attrs['active'] = filter_var($body['active'], FILTER_VALIDATE_BOOLEAN);
        }

        // Slug na criação ou quando o nome muda.
        if (! $editing || $hasName) {
            $base = $name !== '' ? $name : (string) ($existing->name ?? 'produto');
            $slug = Str::slug($base) ?: 'produto';
            if (Product::query()->where('slug', $slug)->where('id', '!=', $productId)->exists()) {
                $slug .= '-'.substr(bin2hex(random_bytes(2)), 0, 4);
            }
            $attrs['slug'] = $slug;
        }

        if ($editing) {
            $existing->update($attrs);

            return new JsonResponse(['data' => ['id' => $productId]]);
        }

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

        $product = Product::query()->create($attrs);

        return new JsonResponse(['data' => ['id' => (int) $product->id]], 201);
    }
}
