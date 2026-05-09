<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;
use Symfony\Component\Console\Input\InputOption;

/**
 * Sincroniza licenças no servidor do marketplace:
 *
 *  1. Pergunta ao Stripe o estado atual de cada Subscription e alinha o
 *     status local — backup caso um webhook tenha sido perdido.
 *  2. Marca `license_revoked_at` para assinaturas em estado terminal
 *     (canceled, incomplete_expired, unpaid).
 *  3. Expira assinaturas cujo `current_period_end` já passou sem renovar.
 *  4. Para cada licença recém-revogada, faz PUSH imediato para o Flarum
 *     do cliente (/api/{short}/license/revoke) — a extensão se desativa
 *     AGORA, sem esperar cache.
 *
 * Modos de execução:
 *   php flarum marketplace:sync-licenses              → uma rodada e sai
 *   php flarum marketplace:sync-licenses --watch      → daemon: loop infinito
 *   php flarum marketplace:sync-licenses --watch --interval=30
 *
 * Para produção use um supervisor (systemd / supervisord / pm2) apontando
 * para `--watch`, assim o processo reinicia sozinho se cair.
 */
class SyncLicensesCommand extends AbstractCommand
{
    protected const TERMINAL_STATUSES = ['canceled', 'incomplete_expired', 'unpaid'];

    public function __construct(
        protected StripeCheckout $stripe,
        protected LicenseNotifier $notifier,
        protected LoggerInterface $logger,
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

        // Captura sinais pra parada limpa (só *nix — em Windows é ignorado).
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
            // Sleep interruptível — checa flag a cada segundo.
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

        // 1) Stripe sync — só subscriptions ainda não revogadas
        $query = Subscription::query()
            ->with('product')
            ->whereNull('license_revoked_at')
            ->whereNotNull('stripe_subscription_id');

        foreach ($query->cursor() as $sub) {
            try {
                $remote = $this->stripe->retrieveSubscription($sub->stripe_subscription_id);
                $status = (string) ($remote->status ?? '');

                if ($status !== '' && $status !== $sub->status) {
                    $sub->status = $status;
                    $synced++;
                }

                if (in_array($status, self::TERMINAL_STATUSES, true)) {
                    $this->revoke($sub, $status);
                    $revoked++;
                    if ($this->notifier->notifyRevoked($sub, $status)) $pushed++;
                    continue;
                }

                $sub->save();
            } catch (\Throwable $e) {
                $this->logger->warning('[sync-licenses] stripe fetch failed', [
                    'subscription_id' => $sub->id,
                    'stripe_id'       => $sub->stripe_subscription_id,
                    'error'           => $e->getMessage(),
                ]);
            }
        }

        // 1b) Recovery: subs revogadas AUTOMATICAMENTE (revoked_by_admin=false)
        //     que voltaram a active/trialing/past_due no Stripe. Cobre o caso
        //     do webhook invoice.payment_succeeded ter sido perdido — sem este
        //     passo defensivo, sub fica presa "revoked" mesmo com Stripe ativo
        //     até admin reativar manualmente. Revogações por admin (refund,
        //     /admin/licenses/revoke) são preservadas — exigem reversão humana.
        $recoverable = Subscription::query()
            ->with('product')
            ->whereNotNull('license_revoked_at')
            ->where('revoked_by_admin', false)
            ->whereNotNull('stripe_subscription_id')
            ->cursor();

        foreach ($recoverable as $sub) {
            try {
                $remote = $this->stripe->retrieveSubscription($sub->stripe_subscription_id);
                $status = (string) ($remote->status ?? '');
                if ($status === 'canceled') $status = 'cancelled';

                $alive = in_array($status, [
                    ...Subscription::ACTIVE_STATUSES,
                    ...Subscription::GRACE_STATUSES,
                ], true);
                if (! $alive) continue;

                $sub->status = $status;
                $sub->license_revoked_at = null;
                $sub->ended_at = null;
                $sub->save();
                $recovered++;

                $this->logger->info('[sync-licenses] subscription auto-recovered', [
                    'subscription_id' => $sub->id,
                    'user_id'         => $sub->user_id,
                    'product_id'      => $sub->product_id,
                    'status'          => $status,
                ]);

                // Push imediato — força cliente a apagar cache e re-checar.
                $pushed += $this->notifier->notifyRecheckAll($sub, 'reactivated');
            } catch (\Throwable $e) {
                $this->logger->warning('[sync-licenses] recovery check failed', [
                    'subscription_id' => $sub->id,
                    'stripe_id'       => $sub->stripe_subscription_id,
                    'error'           => $e->getMessage(),
                ]);
            }
        }

        // 2) Expira por tempo: current_period_end já passou há >5min.
        $cutoff = Carbon::now()->subMinutes(5);
        $toExpire = Subscription::query()
            ->with('product')
            ->whereNull('license_revoked_at')
            ->whereNotNull('current_period_end')
            ->where('current_period_end', '<', $cutoff)
            ->whereIn('status', ['active', 'trialing', 'past_due'])
            ->get();

        foreach ($toExpire as $sub) {
            $sub->status = 'expired';
            $this->revoke($sub, 'expired');
            $expired++;
            if ($this->notifier->notifyRevoked($sub, 'expired')) $pushed++;
        }

        // 2b) Trials one-time expirados — OrderItem.expires_at < now() e
        //     license ainda não revogada. Cobre invites/grants com trial_days
        //     em produto privado. Mantém a Order como histórico (não exclui).
        $trialExpired = OrderItem::query()
            ->with('product', 'order')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', $cutoff)
            ->whereNull('license_revoked_at')
            ->get();

        foreach ($trialExpired as $it) {
            $it->license_revoked_at = Carbon::now();
            $it->save();
            $expired++;
            if ($this->notifier->notifyRevoked($it, 'expired')) $pushed++;
        }

        // 3) REPUSH de todas as revogadas com domain — idempotente, garante
        //    que push anterior que falhou (cliente offline) seja reentregue.
        //    Mesmo comportamento do `check-now` do admin.
        $revokedSubs = Subscription::query()
            ->with('product')
            ->whereNotNull('license_revoked_at')
            ->whereNotNull('license_domain')
            ->get();
        foreach ($revokedSubs as $sub) {
            if ($this->notifier->notifyRevoked($sub, 'revoked')) $repushed++;
        }

        $revokedItems = OrderItem::query()
            ->with('product', 'order')
            ->whereNotNull('license_revoked_at')
            ->whereNotNull('license_domain')
            ->get();
        foreach ($revokedItems as $it) {
            if ($this->notifier->notifyRevoked($it, 'revoked')) $repushed++;
        }

        $this->info(sprintf(
            '[marketplace:sync-licenses] %s synced=%d revoked=%d recovered=%d expired=%d pushed=%d repushed=%d',
            Tz::now()->toTimeString(),
            $synced,
            $revoked,
            $recovered,
            $expired,
            $pushed,
            $repushed
        ));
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
}
