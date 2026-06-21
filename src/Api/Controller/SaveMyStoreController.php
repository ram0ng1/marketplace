<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\SellerGate;
use Ramon\Marketplace\Support\SellerPresenter;

/**
 * Cria (POST) ou atualiza (PATCH) a loja do PRÓPRIO ator. Abrir uma loja
 * exige a permissão marketplace.sell; a loja nasce `pending` e só fica
 * pública após o admin aprovar. O vendedor NUNCA edita status,
 * commission_rate ou os campos da conta Stripe — esses só mudam por fluxo
 * admin (aprovação) ou pelo conector Connect (F1). Ler apenas os campos
 * permitidos é a defesa contra mass-assignment (§7).
 */
class SaveMyStoreController implements RequestHandlerInterface
{
    protected const MAX_BIO_LEN = 2000;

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

        $existing = Seller::forUser($actor);

        if (! $existing && ! $this->gate->canSell($actor)) {
            throw new PermissionDeniedException();
        }

        $body = (array) $request->getParsedBody();
        $seller = $existing ?? new Seller();
        if (! $existing) {
            $seller->user_id = (int) $actor->id;
            $seller->status = Seller::STATUS_PENDING;
        }

        if (array_key_exists('store_name', $body)) {
            $name = trim((string) $body['store_name']);
            if ($name === '') {
                return new JsonResponse(['error' => 'store_name_required'], 422);
            }
            $seller->store_name = mb_substr($name, 0, 120);
        } elseif (! $seller->exists) {
            return new JsonResponse(['error' => 'store_name_required'], 422);
        }

        if (! $seller->exists || array_key_exists('store_slug', $body)) {
            $raw = trim((string) ($body['store_slug'] ?? $seller->store_name));
            $slug = Str::slug($raw) ?: 'loja';
            if (Seller::query()->where('store_slug', $slug)->where('id', '!=', $seller->id ?? 0)->exists()) {
                $slug .= '-' . substr(bin2hex(random_bytes(2)), 0, 4);
            }
            $seller->store_slug = mb_substr($slug, 0, 140);
        }

        if (array_key_exists('bio', $body)) {
            $bio = trim(strip_tags((string) $body['bio']));
            $seller->bio = $bio !== '' ? mb_substr($bio, 0, self::MAX_BIO_LEN) : null;
        }
        if (array_key_exists('logo', $body)) {
            $seller->logo = trim((string) $body['logo']) ?: null;
        }

        $seller->save();

        return new JsonResponse(['data' => SellerPresenter::forOwner($seller)], $existing ? 200 : 201);
    }
}
