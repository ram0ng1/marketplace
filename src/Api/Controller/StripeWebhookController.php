<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\Stripe\EventProcessor;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\StripeEvent;

/**
 * Recebe webhooks da Stripe, valida assinatura, persiste o evento em
 * `marketplace_stripe_events` (dedup por `event_id` UNIQUE) e processa
 * inline via `EventProcessor`.
 *
 */
class StripeWebhookController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
        protected EventProcessor $processor,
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

        $row = $this->persistEvent($event, $payload);

        if ($row && $row->processing_status === 'done') {
            return new JsonResponse(['received' => true, 'deduped' => true]);
        }

        try {
            if ($row) {
                $row->processing_status = 'processing';
                $row->processing_error = null;
                $row->save();
            }

            $this->processor->process($event);

            if ($row) {
                $row->processing_status = 'done';
                $row->save();
            }
        } catch (\Throwable $e) {
            if ($row) {
                $row->processing_status = 'failed';
                $row->processing_error = mb_substr($e->getMessage(), 0, 1000);
                $row->save();
            }

            $this->logger->error('[marketplace] stripe event processing failed: '.$e->getMessage(), [
                'event_row_id' => $row?->id,
                'event_id'     => $event->id,
                'event_type'   => $event->type,
            ]);

            return new JsonResponse(['error' => 'processing_failed'], 500);
        }

        return new JsonResponse(['received' => true]);
    }

    /**
     * Persiste o evento em `marketplace_stripe_events`. Em caso de duplicate
     * key (race da Stripe retransmitindo) devolve a row existente sem
     * reescrever. Se o schema não está disponível (migration ainda não
     * rodou), faz fallback gracioso: registra warning e segue pro processing
     * inline — mantém o webhook funcional mesmo sem a tabela de auditoria.
     */
    protected function persistEvent(\Stripe\Event $event, string $payload): ?StripeEvent
    {
        try {
            $existing = StripeEvent::where('event_id', $event->id)->first();
            if ($existing) return $existing;

            $row = new StripeEvent();
            $row->event_id = $event->id;
            $row->event_type = (string) $event->type;
            $row->processing_status = 'queued';
            $row->raw_body = $payload;
            $row->save();
            return $row;
        } catch (\Throwable $e) {
            $duplicate = null;
            try { $duplicate = StripeEvent::where('event_id', $event->id)->first(); } catch (\Throwable) {}
            if ($duplicate) return $duplicate;

            $this->logger->warning('[marketplace] stripe event audit row failed (will process anyway): '.$e->getMessage(), [
                'event_id'   => $event->id,
                'event_type' => $event->type,
            ]);
            return null;
        }
    }
}
