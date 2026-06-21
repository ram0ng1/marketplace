<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Foundation\Config;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductInvite;

class CreateProductInviteController extends AbstractAdminController
{
    public function __construct(protected Config $config) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($productId);
        if (! $product) throw new RouteNotFoundException();

        $body = (array) $request->getParsedBody();
        $maxUses = (int) ($body['max_uses'] ?? 1);
        if ($maxUses < 0) $maxUses = 0;
        if ($maxUses > 100000) $maxUses = 100000;

        $expiresAt = null;
        $expiresIn = trim((string) ($body['expires_at'] ?? ''));
        if ($expiresIn !== '') {
            try {
                $expiresAt = Carbon::parse($expiresIn);
                if ($expiresAt->isPast()) {
                    return new JsonResponse(['error' => 'expires_in_past'], 422);
                }
            } catch (\Throwable) {
                return new JsonResponse(['error' => 'invalid_expires_at'], 422);
            }
        }

        $note = trim((string) ($body['note'] ?? ''));
        if (mb_strlen($note) > 255) $note = mb_substr($note, 0, 255);

        $comp = filter_var($body['comp'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $trialDays = max(0, min(365, (int) ($body['trial_days'] ?? 0)));
        if ($comp) $trialDays = 0;

        $actor = RequestUtil::getActor($request);

        $plaintext = ProductInvite::generateToken();
        $invite = ProductInvite::create([
            'product_id'         => $product->id,
            'token_hash'         => ProductInvite::hashToken($plaintext),
            'preview'            => substr($plaintext, 0, 6) . '…' . substr($plaintext, -4),
            'created_by_user_id' => $actor->id,
            'max_uses'           => $maxUses,
            'used_count'         => 0,
            'comp'               => $comp,
            'trial_days'         => $trialDays,
            'note'               => $note !== '' ? $note : null,
            'expires_at'         => $expiresAt,
        ]);

        $forumBase = rtrim((string) $this->config->url(), '/');
        $serialized = ListProductInvitesController::serialize($invite->fresh(['createdBy']), $forumBase);
        $serialized['token']     = $plaintext;
        $serialized['claim_url'] = rtrim($forumBase, '/') . '/invite/marketplace/' . $plaintext;

        return new JsonResponse(['data' => $serialized], 201);
    }
}
