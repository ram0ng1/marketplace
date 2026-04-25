<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Flarum\Settings\SettingsRepositoryInterface;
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

        // Renovações próximas (period_end entre agora e agora+N dias)
        $sentRenewal = 0;
        Subscription::with('user', 'product')
            ->whereIn('status', ['active', 'trialing'])
            ->where('cancel_at_period_end', false)
            ->whereBetween('current_period_end', [$now, $cutoff])
            ->where(function ($q) use ($now) {
                $q->whereNull('last_reminder_at')
                  ->orWhere('last_reminder_at', '<', $now->copy()->subDays(2));
            })
            ->chunk(50, function ($subs) use (&$sentRenewal) {
                foreach ($subs as $sub) {
                    if ($this->mailer->sendRenewalReminder($sub)) {
                        $sub->last_reminder_at = Carbon::now();
                        $sub->save();
                        $sentRenewal++;
                    }
                }
            });

        // Subs que terminaram e ainda não notificaram
        $sentExpired = 0;
        Subscription::with('user', 'product')
            ->whereIn('status', ['canceled', 'incomplete_expired', 'unpaid'])
            ->whereNull('expired_notified_at')
            ->chunk(50, function ($subs) use (&$sentExpired) {
                foreach ($subs as $sub) {
                    if ($this->mailer->sendExpired($sub, $sub->status)) {
                        $sub->expired_notified_at = Carbon::now();
                        $sub->save();
                        $sentExpired++;
                    }
                }
            });

        $this->info("Renewal reminders sent: $sentRenewal");
        $this->info("Expired notifications sent: $sentExpired");
        return 0;
    }
}
