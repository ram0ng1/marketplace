<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Job\ProcessStripeEventJob;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\StripeEvent;

/**
 * Recebe webhooks da Stripe, valida assinatura, persiste o evento em
 * `marketplace_stripe_events` (dedup por `event_id` UNIQUE) e enfileira
 * o ProcessStripeEventJob — retornando 200 dentro do SLA de 30s da Stripe.
 *
 * Observação ao operador: a fila default do Flarum é `sync` (handler corre
 * inline na request). Para colher o benefício assíncrono real, configure
 * um driver de fila persistente (redis | database | sqs) em `config.php`.
 */
class StripeWebhookController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $payload = (string) $request->getBody();
        $sigHeader = $request->getHeaderLine('Stripe-Signature');

        try {
            $event = $this->stripe->constructEvent($payload, $sigHeader);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] stripe webhook invalid signature: '.$e->getMessage());
            return new JsonResponse(['error' => 'invalid_signature'], 400);
        }

        $existing = StripeEvent::where('event_id', $event->id)->first();
        if ($existing) {
            return new JsonResponse(['received' => true, 'deduped' => true]);
        }

        try {
            $row = new StripeEvent();
            $row->event_id = $event->id;
            $row->event_type = (string) $event->type;
            $row->processing_status = 'queued';
            $row->raw_body = $payload;
            $row->save();
        } catch (\Throwable $e) {
            $duplicate = StripeEvent::where('event_id', $event->id)->first();
            if ($duplicate) {
                return new JsonResponse(['received' => true, 'deduped' => true]);
            }
            $this->logger->error('[marketplace] stripe webhook persist failed: '.$e->getMessage(), [
                'event_id'   => $event->id,
                'event_type' => $event->type,
            ]);
            return new JsonResponse(['error' => 'persist_failed'], 500);
        }

        try {
            ProcessStripeEventJob::dispatch($row->id);
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] stripe webhook dispatch failed: '.$e->getMessage(), [
                'event_row_id' => $row->id,
                'event_id'     => $event->id,
            ]);
        }

        return new JsonResponse(['received' => true]);
    }
}
