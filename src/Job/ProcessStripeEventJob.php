<?php

namespace Ramon\Marketplace\Job;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\Stripe\EventProcessor;
use Ramon\Marketplace\StripeEvent;

/**
 * Fila do webhook handler da Stripe: o handler HTTP persiste o audit row
 * (dedup por `event_id` UNIQUE) e despacha este job; o trabalho real
 * (transações, provisionamento, fan-out de e-mail) corre aqui. Retries
 * reaproveitam a mesma row de `marketplace_stripe_events`.
 *
 * Não usa `Illuminate\Foundation\Bus\Dispatchable` porque Flarum 2 não
 * inclui o pacote `illuminate/foundation`; o caller injeta
 * `Illuminate\Contracts\Bus\Dispatcher` e chama `dispatchSync(new $job)`.
 */
class ProcessStripeEventJob implements ShouldQueue
{
    use Queueable, InteractsWithQueue, SerializesModels;

    public int $tries = 3;
    public int $timeout = 120;

    public function __construct(public int $eventRowId) {}

    public function handle(EventProcessor $processor, LoggerInterface $logger): void
    {
        $row = StripeEvent::find($this->eventRowId);
        if (! $row) {
            $logger->warning('[marketplace] stripe event row missing on job handle', [
                'event_row_id' => $this->eventRowId,
            ]);
            return;
        }

        if ($row->processing_status === 'done') {
            return;
        }

        $row->processing_status = 'processing';
        $row->processing_error = null;
        $row->save();

        try {
            $event = \Stripe\Event::constructFrom(json_decode($row->raw_body, true));
            $processor->process($event);

            $row->processing_status = 'done';
            $row->processing_error = null;
            $row->save();
        } catch (\Throwable $e) {
            $row->processing_status = 'failed';
            $row->processing_error = mb_substr($e->getMessage(), 0, 1000);
            $row->save();

            $logger->error('[marketplace] stripe event processing failed: '.$e->getMessage(), [
                'event_row_id' => $this->eventRowId,
                'event_id'     => $row->event_id,
                'event_type'   => $row->event_type,
            ]);

            throw $e;
        }
    }
}
