<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductGrant;
use Ramon\Marketplace\Service\OrderFactory;
use Ramon\Marketplace\Service\ProductOwnership;

class CreateProductGrantController extends AbstractAdminController
{
    public function __construct(
        protected OrderFactory $factory,
        protected ProductOwnership $ownership,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($productId);
        if (! $product) throw new RouteNotFoundException();

        $body = (array) $request->getParsedBody();
        $userId    = (int) ($body['user_id']    ?? 0);
        $username  = trim((string) ($body['username'] ?? ''));
        $comp      = filter_var($body['comp'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $trialDays = max(0, min(365, (int) ($body['trial_days'] ?? 0)));

        $user = null;
        if ($userId > 0) {
            $user = User::find($userId);
        } elseif ($username !== '') {
            $user = User::where('username', $username)->first()
                ?? User::where('email', $username)->first();
        }

        if (! $user) {
            return new JsonResponse(['error' => 'user_not_found'], 422);
        }

        $admin = RequestUtil::getActor($request);

        $isComp  = $comp;
        $isTrial = ! $isComp && $trialDays > 0;
        $isFree  = ! $isComp && ! $isTrial && $product->isFree();
        $createsOrder = $isComp || $isTrial || $isFree;

        if ($createsOrder) {
            $result = $this->factory->createGrantOrder(
                $user,
                $product,
                null,
                $admin->id,
                $isTrial ? $trialDays : 0,
            );

            if ($isTrial && $result['created']) {
                ProductGrant::firstOrCreate(
                    ['product_id' => $product->id, 'user_id' => $user->id],
                    ['granted_by_user_id' => $admin->id]
                );
            }

            return new JsonResponse([
                'data' => [
                    'mode'      => $isComp ? 'comp' : ($isTrial ? 'trial' : 'free'),
                    'order_id'  => $result['order']->id,
                    'reference' => $result['order']->reference,
                    'created'   => $result['created'],
                    'duplicate' => $result['duplicate'],
                    'user_id'   => $user->id,
                    'username'  => $user->username,
                ],
            ], $result['created'] ? 201 : 200);
        }

        if ($this->factory->findActiveOrder($user, $product)) {
            return new JsonResponse([
                'data' => [
                    'mode'              => 'paid',
                    'duplicate'         => true,
                    'already_purchased' => true,
                    'user_id'           => $user->id,
                    'username'          => $user->username,
                ],
            ], 200);
        }

        if ($this->ownership->hasActiveGrant($user, $product)) {
            return new JsonResponse([
                'data' => [
                    'mode'      => 'paid',
                    'duplicate' => true,
                    'user_id'   => $user->id,
                    'username'  => $user->username,
                ],
            ], 200);
        }

        $grant = ProductGrant::create([
            'product_id'         => $product->id,
            'user_id'            => $user->id,
            'granted_by_user_id' => $admin->id,
        ]);

        return new JsonResponse([
            'data' => [
                'mode'      => 'paid',
                'grant_id'  => $grant->id,
                'duplicate' => false,
                'user_id'   => $user->id,
                'username'  => $user->username,
            ],
        ], 201);
    }
}
