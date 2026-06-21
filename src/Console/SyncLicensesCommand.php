<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\StripeCompat;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;
use Symfony\Component\Console\Input\InputOption;

class SyncLicensesCommand extends AbstractCommand
{
    protected const TERMINAL_STATUSES = ['canceled', 'incomplete_expired', 'unpaid'];

    /** Lotes do Stripe — máximo do limit do endpoint. */
    protected const STRIPE_PAGE_SIZE = 100;

    /** Tamanho de cada lote de repush por execução. Evita martelo se for grande. */
    protected const REPUSH_BATCH = 200;

    protected const REPUSH_COOLDOWN_HOURS = 24;

    /**
     * Teto de expirações processadas por tick. Sem ele, uma janela de
     * recovery (muitas assinaturas vencendo juntas) carregaria centenas de
     * linhas e dispararia centenas de pushes síncronos num único tick. O
     * restante é coletado nos ticks seguintes — registros já revogados não
     * voltam a casar com a query.
     */
    protected const EXPIRE_BATCH = 500;

    public function __construct(
        protected StripeCheckout $stripe,
        protected LicenseNotifier $notifier,
        protected LoggerInterface $logger,
        protected Tz $tz,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:sync-licenses')
            ->setDescription('Sincroniza assinaturas com Stripe, revoga expiradas e faz push pro cliente.')
            ->addOption('watch', 'w', InputOption::VALUE_NONE, 'Roda em loop contínuo (modo daemon).')
            ->addOption('interval', 'i', InputOption::VALUE_REQUIRED, 'Segundos entre rodadas no modo --watch.', '60');
    }

    protected function fire(): int
    {
        $watch    = (bool) $this->input->getOption('watch');
        $interval = max(5, (int) $this->input->getOption('interval'));

        if (! $watch) {
            $this->runOnce();
            return 0;
        }

        $this->info(sprintf('[marketplace:sync-licenses] watch mode — interval=%ds, pid=%d', $interval, getmypid()));

        $shouldStop = false;
        if (function_exists('pcntl_async_signals')) {
            pcntl_async_signals(true);
            pcntl_signal(SIGTERM, function () use (&$shouldStop) { $shouldStop = true; });
            pcntl_signal(SIGINT,  function () use (&$shouldStop) { $shouldStop = true; });
        }

        while (! $shouldStop) {
            try {
                $this->runOnce();
            } catch (\Throwable $e) {
                $this->logger->error('[marketplace:sync-licenses] tick crashed: ' . $e->getMessage());
            }
            for ($i = 0; $i < $interval && ! $shouldStop; $i++) {
                sleep(1);
            }
        }

        $this->info('[marketplace:sync-licenses] stopping...');
        return 0;
    }

    protected function runOnce(): void
    {
        $synced = $revoked = $expired = $pushed = $repushed = $recovered = 0;

        [$synced, $revoked, $recovered, $pushed] = $this->syncFromStripeBatches();

        $cutoff = Carbon::now()->subMinutes(5);
        $toExpire = Subscription::query()
            ->with('product')
            ->whereNull('license_revoked_at')
            ->whereNotNull('current_period_end')
            ->where('current_period_end', '<', $cutoff)
            ->whereIn('status', ['active', 'trialing', 'past_due'])
            ->limit(self::EXPIRE_BATCH)
            ->get();

        $expireDomains = $this->notifier->prefetchPushDomains($toExpire->pluck('license_key'));
        foreach ($toExpire as $sub) {
            $sub->status = 'expired';
            $this->revoke($sub, 'expired');
            $expired++;
            if ($this->notifier->notifyRevoked($sub, 'expired', $expireDomains[(string) $sub->license_key] ?? '')) {
                $this->markNotified($sub);
                $pushed++;
            }
        }

        $trialExpired = OrderItem::query()
            ->with('product', 'order')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', $cutoff)
            ->whereNull('license_revoked_at')
            ->limit(self::EXPIRE_BATCH)
            ->get();

        $trialDomains = $this->notifier->prefetchPushDomains($trialExpired->pluck('license_key'));
        foreach ($trialExpired as $it) {
            $it->license_revoked_at = Carbon::now();
            $it->save();
            $expired++;
            if ($this->notifier->notifyRevoked($it, 'expired', $trialDomains[(string) $it->license_key] ?? '')) {
                $this->markNotified($it);
                $pushed++;
            }
        }

        $repushed = $this->repushRevoked();

        $this->info(sprintf(
            '[marketplace:sync-licenses] %s synced=%d revoked=%d recovered=%d expired=%d pushed=%d repushed=%d',
            $this->tz->now()->toTimeString(),
            $synced,
            $revoked,
            $recovered,
            $expired,
            $pushed,
            $repushed
        ));
    }

    /**
     * Sincroniza assinaturas Stripe → locais paginando pelo Stripe e
     * batch-load das linhas locais por `whereIn(stripe_subscription_id)`.
     *
     * Histórico: a versão anterior carregava TODA a tabela
     * `marketplace_subscriptions` em memória (`->get()->keyBy(...)`),
     * estourando `memory_limit` em marketplaces com milhares de subs ativas.
     *
     * @return array{int,int,int,int} [synced, revoked, recovered, pushed]
     */
    protected function syncFromStripeBatches(): array
    {
        $synced = $revoked = $recovered = $pushed = 0;

        $startingAfter = null;
        do {
            try {
                $page = $this->stripe->listSubscriptions($startingAfter, self::STRIPE_PAGE_SIZE);
            } catch (\Throwable $e) {
                $this->logger->error('[sync-licenses] stripe list failed: ' . $e->getMessage());
                break;
            }

            $remoteIds = array_values(array_filter(array_map(
                fn ($r) => (string) ($r->id ?? ''),
                $page->data
            )));

            if (empty($remoteIds)) {
                $startingAfter = null;
                continue;
            }

            $locals = Subscription::query()
                ->whereIn('stripe_subscription_id', $remoteIds)
                ->with('product')
                ->get()
                ->keyBy('stripe_subscription_id');

            $pageDomains = $this->notifier->prefetchPushDomains($locals->pluck('license_key'));

            foreach ($page->data as $remote) {
                $sub = $locals->get($remote->id);
                if (! $sub) continue;

                $status = (string) ($remote->status ?? '');
                if ($status === 'canceled') $status = 'cancelled';

                $periodEnd = StripeCompat::periodEnd($remote);
                $changed = false;

                if ($status !== '' && $status !== $sub->status) {
                    $sub->status = $status;
                    $changed = true;
                    $synced++;
                }
                if ($periodEnd && (! $sub->current_period_end || $sub->current_period_end->timestamp !== $periodEnd)) {
                    $sub->current_period_end = Carbon::createFromTimestamp($periodEnd);
                    $changed = true;
                }

                if (in_array($status, self::TERMINAL_STATUSES, true)) {
                    if ($sub->license_revoked_at === null) {
                        $this->revoke($sub, $status);
                        $revoked++;
                        if ($this->notifier->notifyRevoked($sub, $status, $pageDomains[(string) $sub->license_key] ?? '')) {
                            $this->markNotified($sub);
                            $pushed++;
                        }
                    }
                    continue;
                }

                $alive = in_array($status, [
                    ...Subscription::ACTIVE_STATUSES,
                    ...Subscription::GRACE_STATUSES,
                ], true);
                if ($alive
                    && $sub->license_revoked_at !== null
                    && ! ((bool) $sub->revoked_by_admin)) {
                    $sub->license_revoked_at = null;
                    $sub->ended_at = null;
                    $sub->revoke_notified_at = null;
                    $changed = true;
                    $recovered++;
                    $this->logger->info('[sync-licenses] subscription auto-recovered', [
                        'subscription_id' => $sub->id,
                        'user_id'         => $sub->user_id,
                        'product_id'      => $sub->product_id,
                        'status'          => $status,
                    ]);
                    $pushed += $this->notifier->notifyRecheckAll($sub, 'reactivated');
                }

                if ($changed) $sub->save();
            }

            $startingAfter = (count($page->data) > 0 && $page->has_more)
                ? end($page->data)->id
                : null;
        } while ($startingAfter !== null);

        return [$synced, $revoked, $recovered, $pushed];
    }

    protected function repushRevoked(): int
    {
        $cutoff = Carbon::now()->subHours(self::REPUSH_COOLDOWN_HOURS);
        $count = 0;

        $subs = Subscription::query()
            ->with('product')
            ->whereNotNull('license_revoked_at')
            ->whereNotNull('license_domain')
            ->where(function ($q) use ($cutoff) {
                $q->whereNull('revoke_notified_at')
                  ->orWhere('revoke_notified_at', '<', $cutoff);
            })
            ->limit(self::REPUSH_BATCH)
            ->get();

        $subDomains = $this->notifier->prefetchPushDomains($subs->pluck('license_key'));
        foreach ($subs as $sub) {
            if ($this->notifier->notifyRevoked($sub, 'revoked', $subDomains[(string) $sub->license_key] ?? '')) {
                $this->markNotified($sub);
                $count++;
            }
        }

        $items = OrderItem::query()
            ->with('product', 'order')
            ->whereNotNull('license_revoked_at')
            ->whereNotNull('license_domain')
            ->where(function ($q) use ($cutoff) {
                $q->whereNull('revoke_notified_at')
                  ->orWhere('revoke_notified_at', '<', $cutoff);
            })
            ->limit(self::REPUSH_BATCH)
            ->get();

        $itemDomains = $this->notifier->prefetchPushDomains($items->pluck('license_key'));
        foreach ($items as $it) {
            if ($this->notifier->notifyRevoked($it, 'revoked', $itemDomains[(string) $it->license_key] ?? '')) {
                $this->markNotified($it);
                $count++;
            }
        }

        return $count;
    }

    protected function revoke($record, string $reason): void
    {
        $now = Carbon::now();
        $record->license_revoked_at = $now;
        if (property_exists($record, 'ended_at') || $record->getAttribute('ended_at') !== null || $record instanceof Subscription) {
            $record->ended_at = $record->ended_at ?: $now;
        }
        $record->save();
    }

    protected function markNotified($record): void
    {
        $record->revoke_notified_at = Carbon::now();
        $record->save();
    }
}
