<?php

namespace Ramon\Marketplace\Service;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\CartItem;
use Ramon\Marketplace\Product;

class CartManager
{
    public function __construct(
        protected SettingsRepositoryInterface $settings
    ) {}

    protected function scope(ServerRequestInterface $request): array
    {
        try {
            $actor = RequestUtil::getActor($request);
        } catch (\Throwable) {
            $actor = null;
        }
        if ($actor instanceof User && $actor->exists && ! $actor->isGuest()) {
            return ['user_id' => $actor->id, 'session_key' => null];
        }
        $sessionKey = $request->getCookieParams()['marketplace_cart'] ?? null;
        if (! $sessionKey) {
            $sessionKey = bin2hex(random_bytes(16));
        }
        return ['user_id' => null, 'session_key' => $sessionKey];
    }

    public function getScopeForSave(ServerRequestInterface $request): array
    {
        return $this->scope($request);
    }

    public function items(ServerRequestInterface $request)
    {
        $s = $this->scope($request);
        $q = CartItem::with('product.category');
        if ($s['user_id']) {
            $q->where('user_id', $s['user_id']);
        } else {
            $q->where('session_key', $s['session_key']);
        }
        return $q->get();
    }

    public function add(ServerRequestInterface $request, int $productId, int $qty = 1): CartItem
    {
        $product = Product::findOrFail($productId);
        if (! $product->active) {
            throw new \RuntimeException('Produto indisponível');
        }
        if ($product->isPhysical() && ! (bool) $this->settings->get('marketplace.physical_enabled', '1')) {
            throw new \RuntimeException('Venda de produtos físicos desabilitada');
        }
        if ($product->isPhysical() && $product->stock < $qty) {
            throw new \RuntimeException('Estoque insuficiente');
        }

        $s = $this->scope($request);
        $item = CartItem::where('product_id', $productId);
        if ($s['user_id']) {
            $item->where('user_id', $s['user_id']);
        } else {
            $item->where('session_key', $s['session_key']);
        }
        $item = $item->first();

        if ($item) {
            $item->quantity = min(
                $product->isPhysical() ? $product->stock : 999,
                $item->quantity + $qty
            );
            $item->save();
        } else {
            $item = CartItem::create([
                'user_id'     => $s['user_id'],
                'session_key' => $s['session_key'],
                'product_id'  => $productId,
                'quantity'    => $qty,
            ]);
        }
        return $item;
    }

    public function update(ServerRequestInterface $request, int $itemId, int $qty): CartItem
    {
        $item = $this->findOwnedItem($request, $itemId);
        $item->quantity = max(1, $qty);
        $item->save();
        return $item;
    }

    public function remove(ServerRequestInterface $request, int $itemId): void
    {
        $this->findOwnedItem($request, $itemId)->delete();
    }

    public function clear(ServerRequestInterface $request): void
    {
        $s = $this->scope($request);
        $q = CartItem::query();
        if ($s['user_id']) {
            $q->where('user_id', $s['user_id']);
        } else {
            $q->where('session_key', $s['session_key']);
        }
        $q->delete();
    }

    protected function findOwnedItem(ServerRequestInterface $request, int $itemId): CartItem
    {
        $s = $this->scope($request);
        $q = CartItem::where('id', $itemId);
        if ($s['user_id']) {
            $q->where('user_id', $s['user_id']);
        } else {
            $q->where('session_key', $s['session_key']);
        }
        $item = $q->first();
        if (! $item) {
            throw new \RuntimeException('Item não encontrado no carrinho');
        }
        return $item;
    }

    public function totals(ServerRequestInterface $request): array
    {
        $items = $this->items($request);
        $subtotal = 0.0;
        $shipping = 0.0;
        $hasPhysical = false;

        foreach ($items as $it) {
            if (! $it->product) continue;
            $subtotal += (float) $it->product->price * $it->quantity;
            if ($it->product->isPhysical()) {
                $hasPhysical = true;
                $shipping += (float) $it->product->shipping_cost * $it->quantity;
            }
        }

        $freeOver = (float) $this->settings->get('marketplace.free_shipping_over', 0);
        if ($hasPhysical && $freeOver > 0 && $subtotal >= $freeOver) {
            $shipping = 0.0;
        }
        if (! $hasPhysical) {
            $shipping = 0.0;
        }

        return [
            'subtotal' => round($subtotal, 2),
            'shipping' => round($shipping, 2),
            'total'    => round($subtotal + $shipping, 2),
            'count'    => $items->sum('quantity'),
        ];
    }
}
