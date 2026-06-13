<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\SellerReview;
use Ramon\Marketplace\Service\SellerReviewService;

/**
 * Cria/atualiza a avaliação do ator sobre uma loja. Exige prova de compra
 * (comprou daquele vendedor) e um voto por (autor, loja) — UNIQUE no banco +
 * updateOrCreate. O corpo é saneado (§9). Recalcula a nota da loja.
 */
class CreateSellerReviewController implements RequestHandlerInterface
{
    public function __construct(
        protected SellerReviewService $reviews,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $sellerId = (int) ($request->getQueryParams()['id'] ?? 0);
        $seller = Seller::query()
            ->where('id', $sellerId)
            ->where('status', Seller::STATUS_ACTIVE)
            ->first();
        if ($seller === null) {
            throw new RouteNotFoundException();
        }

        // O vendedor não avalia a própria loja (anti-fraude de nota).
        if ((int) $actor->id === (int) $seller->user_id) {
            return new JsonResponse(['error' => 'self_review'], 403);
        }

        if (! $this->reviews->hasPurchased($actor, $seller)) {
            return new JsonResponse(['error' => 'purchase_required'], 403);
        }

        $body = (array) $request->getParsedBody();
        $rating = max(1, min(5, (int) ($body['rating'] ?? 0)));
        $text = $this->reviews->sanitize((string) ($body['body'] ?? ''));

        // A avaliação (positiva ou negativa) nasce PENDENTE e só aparece na loja
        // após o admin aprovar (moderação). Editar uma review já aprovada a
        // devolve para pendente — recompute() só conta as aprovadas.
        $review = SellerReview::query()->updateOrCreate(
            ['author_id' => (int) $actor->id, 'seller_id' => (int) $seller->id],
            [
                'order_id' => $this->reviews->proofOrderId($actor, $seller),
                'rating'   => $rating,
                'body'     => $text !== '' ? $text : null,
                'approved' => false,
            ]
        );

        $this->reviews->recompute($seller);

        return new JsonResponse(['data' => [
            'id'       => (int) $review->id,
            'rating'   => (int) $review->rating,
            'body'     => $review->body,
            'approved' => false,
            'pending'  => true,
        ]], 201);
    }
}
