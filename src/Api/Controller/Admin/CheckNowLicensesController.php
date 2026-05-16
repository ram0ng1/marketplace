<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;

class CheckNowLicensesController extends AbstractAdminController
{
    protected const TERMINAL_STATUSES = ['canceled', 'incomplete_expired', 'unpaid'];

    public function __construct(
        protected StripeCheckout $stripe,
        protected LicenseNotifier $notifier,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $startedAt = Tz::now();
        $synced = $revoked = $expired = $pushed = $repushed = $failed = 0;
        $rechecked = 0;
        $errors = [];

        $subs = Subscription::query()
            ->with('product')
            ->whereNull('license_revoked_at')
            ->whereNotNull('stripe_subscription_id')
            ->get();

        foreach ($subs as $sub) {
            try {
                $remote = $this->stripe->retrieveSubscription($sub->stripe_subscription_id);
                $status = (string) ($remote->status ?? '');

                if ($status !== '' && $status !== $sub->status) {
                    $sub->status = $status;
                    $synced++;
                }

                if (in_array($status, self::TERMINAL_STATUSES, true)) {
                    $sub->license_revoked_at = Carbon::now();
                    $sub->ended_at = $sub->ended_at ?: Carbon::now();
                    $sub->save();
                    $revoked++;
                    $pushed += $this->notifier->notifyRevokedAll($sub, $status);
                    continue;
                }

                $sub->save();
            } catch (\Throwable $e) {
                $failed++;
                $errors[] = 'sub#' . $sub->id . ': ' . $e->getMessage();
            }
        }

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
            $sub->license_revoked_at = Carbon::now();
            $sub->ended_at = $sub->ended_at ?: Carbon::now();
            $sub->save();
            $expired++;
            $pushed += $this->notifier->notifyRevokedAll($sub, 'expired');
        }

        $pushFailures = [];

        $keysWithDomains = LicenseDomain::where('blocked', false)
            ->distinct()
            ->pluck('license_key')
            ->all();

        $revokedSubs = Subscription::query()
            ->with('product')
            ->whereNotNull('license_revoked_at')
            ->whereNotNull('license_key')
            ->whereIn('license_key', $keysWithDomains)
            ->get();
        foreach ($revokedSubs as $sub) {
            $okCount = $this->notifier->notifyRevokedAll($sub, 'revoked');
            if ($okCount > 0) {
                $repushed += $okCount;
            } else {
                $r = $this->notifier->lastResult();
                if ($r) $pushFailures[] = array_merge(['scope' => 'sub', 'id' => $sub->id], $r);
            }
        }

        $revokedItems = OrderItem::query()
            ->with('product', 'order')
            ->whereNotNull('license_revoked_at')
            ->whereNotNull('license_key')
            ->whereIn('license_key', $keysWithDomains)
            ->get();
        foreach ($revokedItems as $it) {
            $okCount = $this->notifier->notifyRevokedAll($it, 'revoked');
            if ($okCount > 0) {
                $repushed += $okCount;
            } else {
                $r = $this->notifier->lastResult();
                if ($r) $pushFailures[] = array_merge(['scope' => 'item', 'id' => $it->id], $r);
            }
        }

        $revokedNoDomain = Subscription::whereNotNull('license_revoked_at')
                ->whereNotNull('license_key')
                ->whereNotIn('license_key', $keysWithDomains)
                ->count()
            + OrderItem::whereNotNull('license_revoked_at')
                ->whereNotNull('license_key')
                ->whereNotIn('license_key', $keysWithDomains)
                ->count();

        $activeSubs = Subscription::query()
            ->with('product')
            ->whereNull('license_revoked_at')
            ->whereNotNull('license_key')
            ->whereIn('license_key', $keysWithDomains)
            ->whereIn('status', ['active', 'trialing', 'past_due'])
            ->get();
        foreach ($activeSubs as $sub) {
            $rechecked += $this->notifier->notifyRecheckAll($sub, 'admin_check_now');
        }
        $activeItems = OrderItem::query()
            ->with('product', 'order')
            ->whereNull('license_revoked_at')
            ->whereNotNull('license_key')
            ->whereIn('license_key', $keysWithDomains)
            ->whereHas('order', fn ($q) => $q
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->get();
        foreach ($activeItems as $it) {
            $rechecked += $this->notifier->notifyRecheckAll($it, 'admin_check_now');
        }

        return new JsonResponse(['data' => [
            'started_at'        => Tz::iso($startedAt),
            'finished_at'       => Tz::iso(Tz::now()),
            'synced'            => $synced,
            'revoked'           => $revoked,
            'expired'           => $expired,
            'pushed'            => $pushed,
            'repushed'          => $repushed,
            'rechecked'         => $rechecked,
            'failed'            => $failed,
            'revoked_no_domain' => $revokedNoDomain,
            'errors'            => array_slice($errors, 0, 10),
            'push_failures'     => array_slice($pushFailures, 0, 10),
        ]]);
    }
}
