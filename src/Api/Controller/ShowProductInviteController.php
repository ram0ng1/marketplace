<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\ProductInvite;
use Ramon\Marketplace\Service\ClientIp;
use Ramon\Marketplace\Service\ProductOwnership;

/**
 * GET /api/marketplace/invites/{token}
 *
 * Preview público: retorna metadata mínima do produto + status do invite.
 * Para o user decidir se "Aceitar". Não cria nada — claim é POST separado.
 *
 * Retorna 404 quando o token não existe (não vaza diferença entre
 * "nunca existiu" e "revogado/expirado": revogado/expirado retorna o
 * preview com status=expired/revoked/exhausted pra UI explicar).
 */
class ShowProductInviteController implements RequestHandlerInterface
{
    public function __construct(
        protected Config $config,
        protected ProductOwnership $ownership,
        protected CacheRepository $cache,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $token = trim((string) ($request->getQueryParams()['token'] ?? ''));
        // Caps explícitos (CLAUDE.md §13.8): floor 16 evita 1-char probe;
        // ceiling 64 mantém compat com `generateToken` (43 chars base64url).
        if ($token === '' || strlen($token) < 16 || strlen($token) > 64) {
            throw new RouteNotFoundException();
        }

        // Rate-limit per-IP — defesa contra probing em massa do espaço
        // de tokens. Fixed-window por minuto.
        $bucket = 'mp.invite.show.' . substr(hash('sha256', ClientIp::resolve($request)), 0, 16)
            . '.' . floor(time() / 60);
        $hits = (int) $this->cache->get($bucket, 0);
        if ($hits >= 50) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($bucket, $hits + 1, 60);

        $invite = ProductInvite::with('product.category')
            ->where('token_hash', ProductInvite::hashToken($token))
            ->first();

        if (! $invite || ! $invite->product) throw new RouteNotFoundException();
        $product = $invite->product;

        // already_claimed: se o actor logado já tem ordem ativa pro produto.
        // UI usa pra mostrar "Você já tem acesso" + link direto pro produto
        // (sem precisar reclamar — não é obstáculo, é atalho).
        $actor = RequestUtil::getActor($request);
        $alreadyClaimed = false;
        if ($actor && ! $actor->isGuest()) {
            $alreadyClaimed = $this->ownership->owns($actor, $product);
        }

        $forumBase = rtrim((string) $this->config->url(), '/');
        $productUrl = $forumBase;
        if ($product->package_name && str_contains($product->package_name, '/')) {
            [$v, $n] = explode('/', $product->package_name, 2);
            $productUrl .= '/extension/' . $v . '/' . $n;
        } elseif ($product->slug) {
            $productUrl .= '/item/' . $product->slug;
        } else {
            $productUrl .= '/product/' . $product->id;
        }

        return new JsonResponse(['data' => [
            // Echo do plaintext recebido — só pra UI continuar usando como
            // identificador no claim subsequent. Token NÃO persiste no DB
            // mais (token_hash + preview).
            'token'           => $token,
            'status'          => $invite->status(),
            'already_claimed' => $alreadyClaimed,
            'expires_at'      => $invite->expires_at?->toIso8601String(),
            'max_uses'        => $invite->max_uses,
            'used_count'      => $invite->used_count,
            'note'            => $invite->note,
            // Flags que mudam o que o claim entrega:
            //  comp=true       → presente (Order $0 mesmo pra produto pago)
            //  trial_days>0    → trial (Order $0 com licença expirando em N dias)
            'is_comp'         => $invite->isComp(),
            'trial_days'      => (int) $invite->trial_days,
            'product'         => [
                'id'           => $product->id,
                'name'         => $product->name,
                'slug'         => $product->slug,
                'package_name' => $product->package_name,
                'image'        => $product->image,
                'description'  => $product->description,
                'type'         => $product->type,
                'price'        => (float) $product->price,
                // Grátis = open_source ou price=0. Define se o claim cria
                // Order $0 imediato ou só ProductGrant + redirect pro checkout.
                'is_free'      => $product->isFree(),
                'is_composer'  => $product->isComposer(),
                'is_subscription' => $product->isSubscription(),
                'billing_cycle'=> $product->billing_cycle ?? 'one_time',
                'category'     => $product->category?->name,
                'url'          => $productUrl,
            ],
        ]]);
    }
}
