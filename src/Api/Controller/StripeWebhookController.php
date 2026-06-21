<?php

namespace Ramon\Marketplace\Api\Controller;

use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Job\ProcessStripeEventJob;
use Ramon\Marketplace\Service\Stripe\EventProcessor;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\StripeEvent;

/**
 * Recebe webhooks da Stripe, valida assinatura, persiste o evento em
 * `marketplace_stripe_events` (dedup por `event_id` UNIQUE) e despacha
 * `ProcessStripeEventJob` via `BusDispatcher::dispatch()`. Flarum 2 não
 * inclui `illuminate/foundation`, então o trait `Dispatchable` (e o
 * `terminating()` que `dispatchAfterResponse` depende) ficam indisponíveis;
 * o `Bus\Dispatcher` injetado é a forma idiomática (mesmo padrão de
 * `flarum/core/src/Api/Controller/CreateTokenController.php`).
 *
 * Sobre `dispatch()` vs `dispatchSync()`: usamos `dispatch()` para que
 * `$tries=3` e `$timeout=120` declarados no Job sejam respeitados pelo
 * worker da fila configurada. Em instalações sem worker (queue driver
 * `sync`, que é o default Flarum), o `dispatch()` ainda executa inline
 * pelo `SyncQueue` — mesmo comportamento prático de antes, mas operadores
 * com Redis/database/SQS workers ganham retry automático em falhas
 * transitórias (DB indisponível por segundos, timeout Stripe API).
 */
class StripeWebhookController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
        protected EventProcessor $processor,
        protected BusDispatcher $bus,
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

        if ($row) {
            try {
                $this->bus->dispatch(new ProcessStripeEventJob($row->id));
            } catch (\Throwable $e) {
                $this->logger->error('[marketplace] stripe event processing failed (job throw): '.$e->getMessage(), [
                    'event_row_id' => $row->id,
                    'event_id'     => $event->id,
                    'event_type'   => $event->type,
                    'trace'        => $e->getTraceAsString(),
                ]);

                return new JsonResponse(['received' => true, 'processed' => false], 200);
            }
            return new JsonResponse(['received' => true]);
        }

        return $this->processWithoutAuditRow($event);
    }

    /**
     * Caminho raro: a tabela de auditoria está indisponível (janela entre
     * deploy do código e execução da migration). Processa síncrono para não
     * rejeitar o evento — a Stripe retentaria e amplificaria a carga.
     */
    protected function processWithoutAuditRow(\Stripe\Event $event): ResponseInterface
    {
        try {
            $this->processor->process($event);
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] stripe event processing failed (no audit row): '.$e->getMessage(), [
                'event_id'   => $event->id,
                'event_type' => $event->type,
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
