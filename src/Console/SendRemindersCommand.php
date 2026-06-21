<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Subscription;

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
        $this->logger->info('[marketplace] ' . $msg);
        return 0;
    }
}
