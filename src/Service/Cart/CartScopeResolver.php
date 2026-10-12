<?php

namespace Ramon\Marketplace\Service\Cart;

use Flarum\Http\RequestUtil;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Builder;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\CartItem;
use WeakMap;

/**
 * Resolve o dono do carrinho de um request: o usuário autenticado ou, para
 * convidados, a `session_key` do cookie `marketplace_cart`.
 *
 * Memoiza por request. Sem isso, um convidado sem cookie ganharia um
 * `random_bytes(16)` novo a cada chamada — e como o handler de add consulta o
 * escopo três vezes (controller, add(), totals()), o item seria gravado numa
 * session_key e os totais lidos de outra (linha órfã + id fantasma + count=0).
 * O `WeakMap` solta a entrada junto com o request: o singleton não acumula
 * estado nem devolve o escopo de um request antigo cujo object id foi
 * reaproveitado num processo de longa duração.
 */
class CartScopeResolver
{
    /** @var WeakMap<ServerRequestInterface, array<string, mixed>> */
    protected WeakMap $cache;

    public function __construct()
    {
        $this->cache = new WeakMap();
    }

    /**
     * @return array{user_id: ?int, session_key: ?string}
     */
    public function resolve(ServerRequestInterface $request): array
    {
        if ($this->cache->offsetExists($request)) {
            return $this->cache->offsetGet($request);
        }

        $scope = $this->compute($request);
        $this->cache->offsetSet($request, $scope);

        return $scope;
    }

    /**
     * @return array{user_id: ?int, session_key: ?string}
     */
    protected function compute(ServerRequestInterface $request): array
    {
        try {
            $actor = RequestUtil::getActor($request);
        } catch (\Throwable) {
            $actor = null;
        }
        if ($actor instanceof User && $actor->exists && !$actor->isGuest()) {
            return ['user_id' => (int) $actor->id, 'session_key' => null];
        }

        $cookie = $request->getCookieParams()['marketplace_cart'] ?? null;
        $sessionKey = (is_string($cookie) && $cookie) ? $cookie : bin2hex(random_bytes(16));

        return ['user_id' => null, 'session_key' => $sessionKey];
    }

    /**
     * Restringe uma query de itens ao carrinho do request.
     *
     * @param  Builder<CartItem> $query
     * @return Builder<CartItem>
     */
    public function constrain(Builder $query, ServerRequestInterface $request): Builder
    {
        $scope = $this->resolve($request);
        if ($scope['user_id']) {
            return $query->where('user_id', $scope['user_id']);
        }
        return $query->where('session_key', $scope['session_key']);
    }
}
