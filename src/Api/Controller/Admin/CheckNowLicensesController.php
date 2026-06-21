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
        protected Tz $tz,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $startedAt = $this->tz->now();
        $stats = ['synced' => 0, 'revoked' => 0, 'expired' => 0, 'pushed' => 0,
                  'repushed' => 0, 'rechecked' => 0, 'failed' => 0,
                  'revoked_no_domain' => 0, 'errors' => [], 'push_failures' => []];

        $this->syncActiveStripeSubscriptions($stats);
        $this->expireOverdueSubscriptions($stats);

        $keysWithDomains = LicenseDomain::where('blocked', false)->distinct()->pluck('license_key')->all();
        $this->repushRevokedToActiveDomains($keysWithDomains, $stats);
        $stats['revoked_no_domain'] = $this->countRevokedWithoutDomain($keysWithDomains);
        $this->recheckActiveLicenses($keysWithDomains, $stats);

        return new JsonResponse(['data' => [
            'started_at'        => $this->tz->iso($startedAt),
            'finished_at'       => $this->tz->iso($this->tz->now()),
            'synced'            => $stats['synced'],
            'revoked'           => $stats['revoked'],
            'expired'           => $stats['expired'],
            'pushed'            => $stats['pushed'],
            'repushed'          => $stats['repushed'],
            'rechecked'         => $stats['rechecked'],
            'failed'            => $stats['failed'],
            'revoked_no_domain' => $stats['revoked_no_domain'],
            'errors'            => array_slice($stats['errors'], 0, 10),
            'push_failures'     => array_slice($stats['push_failures'], 0, 10),
        ]]);
    }

    /**
     * Sincroniza com a Stripe TODAS as assinaturas ativas locais — status
     * atualizado e, se a Stripe diz que entrou em status terminal
     * (canceled/expired/unpaid), revoga a licença local + dispara push.
     */
    protected function syncActiveStripeSubscriptions(array &$stats): void
    {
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
                    $stats['synced']++;
                }

                if (in_array($status, self::TERMINAL_STATUSES, true)) {
                    $sub->license_revoked_at = Carbon::now();
                    $sub->ended_at = $sub->ended_at ?: Carbon::now();
                    $sub->save();
                    $stats['revoked']++;
                    $stats['pushed'] += $this->notifier->notifyRevokedAll($sub, $status);
                    continue;
                }

                $sub->save();
            } catch (\Throwable $e) {
                $stats['failed']++;
                $stats['errors'][] = 'sub#' . $sub->id . ': ' . $e->getMessage();
            }
        }
    }

    /**
     * Pega assinaturas ainda marcadas como ativas mas com `current_period_end`
     * já passado (Stripe não notificou via webhook por algum motivo). Marca
     * como expired + revoga + push.
     */
    protected function expireOverdueSubscriptions(array &$stats): void
    {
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
            $stats['expired']++;
            $stats['pushed'] += $this->notifier->notifyRevokedAll($sub, 'expired');
        }
    }

    /**
     * Re-push do estado "revoked" pra licenças que já estavam revogadas
     * mas têm domínios cadastrados (cliente ativo e talvez acreditando
     * que ainda funciona). Cobre o caso de retry após push prévio falhar.
     *
     * @param list<string> $keysWithDomains
     */
    protected function repushRevokedToActiveDomains(array $keysWithDomains, array &$stats): void
    {
        $revokedSubs = Subscription::query()->with('product')
            ->whereNotNull('license_revoked_at')->whereNotNull('license_key')
            ->whereIn('license_key', $keysWithDomains)->get();
        foreach ($revokedSubs as $sub) {
            $this->pushRevokedRecord($sub, 'sub', $stats);
        }

        $revokedItems = OrderItem::query()->with('product', 'order')
            ->whereNotNull('license_revoked_at')->whereNotNull('license_key')
            ->whereIn('license_key', $keysWithDomains)->get();
        foreach ($revokedItems as $it) {
            $this->pushRevokedRecord($it, 'item', $stats);
        }
    }

    protected function pushRevokedRecord($record, string $scope, array &$stats): void
    {
        $okCount = $this->notifier->notifyRevokedAll($record, 'revoked');
        if ($okCount > 0) {
            $stats['repushed'] += $okCount;
            return;
        }
        $r = $this->notifier->lastResult();
        if ($r) $stats['push_failures'][] = array_merge(['scope' => $scope, 'id' => $record->id], $r);
    }

    /**
     * @param list<string> $keysWithDomains
     */
    protected function countRevokedWithoutDomain(array $keysWithDomains): int
    {
        return Subscription::whereNotNull('license_revoked_at')
                ->whereNotNull('license_key')
                ->whereNotIn('license_key', $keysWithDomains)
                ->count()
            + OrderItem::whereNotNull('license_revoked_at')
                ->whereNotNull('license_key')
                ->whereNotIn('license_key', $keysWithDomains)
                ->count();
    }

    /**
     * Dispara recheck nas licenças ATIVAS (não revogadas) que têm domínios
     * cadastrados — força o customer a re-validar contra nosso endpoint.
     * Usado como "kick" no admin pra forçar consistência sem esperar o
     * cron normal.
     *
     * @param list<string> $keysWithDomains
     */
    protected function recheckActiveLicenses(array $keysWithDomains, array &$stats): void
    {
        $activeSubs = Subscription::query()->with('product')
            ->whereNull('license_revoked_at')->whereNotNull('license_key')
            ->whereIn('license_key', $keysWithDomains)
            ->whereIn('status', ['active', 'trialing', 'past_due'])
            ->get();
        foreach ($activeSubs as $sub) {
            $stats['rechecked'] += $this->notifier->notifyRecheckAll($sub, 'admin_check_now');
        }

        $activeItems = OrderItem::query()->with('product', 'order')
            ->whereNull('license_revoked_at')->whereNotNull('license_key')
            ->whereIn('license_key', $keysWithDomains)
            ->whereHas('order', fn ($q) => $q
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->get();
        foreach ($activeItems as $it) {
            $stats['rechecked'] += $this->notifier->notifyRecheckAll($it, 'admin_check_now');
        }
    }
}
