<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\StripeCheckout;

/**
 * POST /marketplace/admin/stripe/resync
 *
 * Zera os IDs Stripe (stripe_product_id, stripe_price_id, stripe_price_id_yearly)
 * de TODOS os produtos recorrentes e re-cria via syncStripePrice — usado
 * quando o admin troca a chave Stripe de test pra live (ou vice-versa) e
 * os IDs antigos não existem na nova conta.
 *
 * Operação destrutiva localmente (apaga ponteiros), mas idempotente:
 * roda novamente se algum produto falhar e recria os faltantes. Não
 * afeta clientes já assinados — Stripe mantém Subscriptions ativas
 * apontando pros Prices antigos da OUTRA conta. Sub futura criada após
 * o resync usa o Price novo.
 *
 * Body opcional: `{ only: [productId, ...] }` pra ressincronizar apenas
 * alguns produtos. Sem isso, processa todos os recorrentes.
 */
class ResyncStripeController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        if (! $this->stripe->isEnabled()) {
            return new JsonResponse(['error' => 'stripe_disabled'], 422);
        }

        $body = (array) ($request->getParsedBody() ?? []);
        $only = isset($body['only']) && is_array($body['only'])
            ? array_filter(array_map('intval', $body['only']))
            : null;

        $query = Product::query()->whereIn('billing_cycle', ['monthly', 'yearly']);
        if ($only) $query->whereIn('id', $only);

        $synced  = 0;
        $skipped = 0;
        $failed  = [];

        foreach ($query->get() as $product) {
            // Zera os ponteiros locais — força syncStripePrice a recriar
            // tudo do zero (não tenta retrieve do ID inválido).
            $product->stripe_product_id      = null;
            $product->stripe_price_id        = null;
            $product->stripe_price_id_yearly = null;

            try {
                if ($this->stripe->syncStripePrice($product)) {
                    $product->save();
                    $synced++;
                } else {
                    $skipped++;
                }
            } catch (\Throwable $e) {
                // Mensagem completa fica só no log — Stripe SDK pode incluir
                // request_id e hint de secret no exception text.
                $this->logger->warning('[marketplace] resync stripe failed', [
                    'product_id' => $product->id,
                    'error'      => $e->getMessage(),
                ]);
                $failed[] = ['id' => $product->id, 'name' => $product->name, 'error' => 'stripe_sync_failed'];
            }
        }

        return new JsonResponse(['data' => [
            'synced'  => $synced,
            'skipped' => $skipped,
            'failed'  => $failed,
        ]]);
    }
}
