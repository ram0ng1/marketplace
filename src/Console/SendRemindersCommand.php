<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Subscription;

/**
 * php flarum marketplace:send-reminders
 *
 * Roda diariamente. Manda lembrete de renovação para subs ativas que
 * vencem nos próximos N dias (default 3) — usando flag last_reminder_at
 * pra evitar duplicação se o cron disparar várias vezes ao dia.
 *
 * Também detecta subs que JÁ expiraram (canceled / period passou) e
 * que ainda não receberam o aviso de expiração.
 */
class SendRemindersCommand extends AbstractCommand
{
    public function __construct(
        protected MarketplaceMailer $mailer,
        protected SettingsRepositoryInterface $settings,
        protected LoggerInterface $logger,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:send-reminders')
            ->setDescription('Envia e-mails de renovação e expiração para subs.');
    }

    protected function fire(): int
    {
        $daysAhead = (int) $this->settings->get('marketplace.email_renewal_days_before', 3);
        if ($daysAhead < 1) $daysAhead = 3;

        $now    = Carbon::now();
        $cutoff = (clone $now)->addDays($daysAhead);

        // Renovações próximas (period_end entre agora e agora+N dias).
        // Usamos `$now` capturado UMA vez para a query E para o save —
        // mantém timestamps consistentes entre filtro e marcação.
        $sentRenewal = 0;
        Subscription::with('user', 'product')
            ->whereIn('status', ['active', 'trialing'])
            ->where('cancel_at_period_end', false)
            ->whereBetween('current_period_end', [$now, $cutoff])
            ->where(function ($q) use ($now) {
                $q->whereNull('last_reminder_at')
                  ->orWhere('last_reminder_at', '<', $now->copy()->subDays(2));
            })
            ->chunk(50, function ($subs) use (&$sentRenewal, $now) {
                foreach ($subs as $sub) {
                    if ($this->mailer->sendRenewalReminder($sub)) {
                        $sub->last_reminder_at = $now;
                        $sub->save();
                        $sentRenewal++;
                    }
                }
            });

        // Subs que terminaram e ainda não notificaram. Aceitamos os
        // dois spellings ('canceled' US — Stripe; 'cancelled' UK —
        // legado de versões anteriores do plugin) pra não perder subs
        // notificáveis que foram criadas antes da padronização.
        $sentExpired = 0;
        Subscription::with('user', 'product')
            ->whereIn('status', ['canceled', 'cancelled', 'incomplete_expired', 'unpaid'])
            ->whereNull('expired_notified_at')
            ->chunk(50, function ($subs) use (&$sentExpired, $now) {
                foreach ($subs as $sub) {
                    if ($this->mailer->sendExpired($sub, $sub->status)) {
                        $sub->expired_notified_at = $now;
                        $sub->save();
                        $sentExpired++;
                    }
                }
            });

        $msg = "Marketplace reminders: renewal=$sentRenewal expired=$sentExpired (days_ahead=$daysAhead)";
        $this->info($msg);
        // Log info-level pra auditoria em produção (cron costuma rodar
        // sem terminal — sem isso não há registro de "rodou e enviou X").
        $this->logger->info('[marketplace] ' . $msg);
        return 0;
    }
}
