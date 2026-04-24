<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;

/**
 * POST /marketplace/admin/licenses/check-now
 *
 * Dispara SINCRONIA IMEDIATA sem esperar o scheduler:
 *  1. Pergunta ao Stripe o estado atual das subscriptions e alinha o local.
 *  2. Revoga (license_revoked_at = now) as que voltam em estado terminal.
 *  3. Expira por tempo: current_period_end < now (UTC-3).
 *  4. Para cada licença recém-revogada, chama LicenseNotifier → push pro
 *     Flarum cliente que desativa a extensão na hora.
 *
 * Retorna um resumo pro admin saber o que aconteceu.
 */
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
        $errors = [];

        // 1) Subscriptions com Stripe — sincroniza status remoto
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
                    if ($this->notifier->notifyRevoked($sub, $status)) $pushed++;
                    continue;
                }

                $sub->save();
            } catch (\Throwable $e) {
                $failed++;
                $errors[] = 'sub#' . $sub->id . ': ' . $e->getMessage();
            }
        }

        // 2) Expira por tempo — current_period_end já passou há >5min (SP)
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
            if ($this->notifier->notifyRevoked($sub, 'expired')) $pushed++;
        }

        // 3) REPUSH — reenvia o aviso pra TODAS as licenças revogadas que
        //    têm domínio conhecido. Idempotente: se o cliente já desabilitou,
        //    o endpoint remoto só responde 200 de novo. Registra detalhe
        //    dos pushes que falharam pra admin diagnosticar.
        $pushFailures = [];

        $revokedSubs = Subscription::query()
            ->with('product')
            ->whereNotNull('license_revoked_at')
            ->whereNotNull('license_domain')
            ->get();
        foreach ($revokedSubs as $sub) {
            if ($this->notifier->notifyRevoked($sub, 'revoked')) {
                $repushed++;
            } else {
                $r = $this->notifier->lastResult();
                if ($r) $pushFailures[] = array_merge(['scope' => 'sub', 'id' => $sub->id], $r);
            }
        }

        $revokedItems = OrderItem::query()
            ->with('product', 'order')
            ->whereNotNull('license_revoked_at')
            ->whereNotNull('license_domain')
            ->get();
        foreach ($revokedItems as $it) {
            if ($this->notifier->notifyRevoked($it, 'revoked')) {
                $repushed++;
            } else {
                $r = $this->notifier->lastResult();
                if ($r) $pushFailures[] = array_merge(['scope' => 'item', 'id' => $it->id], $r);
            }
        }

        // Licenças revogadas sem domain registrado (não dá pra pushar).
        $revokedNoDomain = Subscription::whereNotNull('license_revoked_at')
                ->whereNull('license_domain')->count()
            + OrderItem::whereNotNull('license_revoked_at')
                ->whereNull('license_domain')->count();

        return new JsonResponse(['data' => [
            'started_at'        => Tz::iso($startedAt),
            'finished_at'       => Tz::iso(Tz::now()),
            'synced'            => $synced,
            'revoked'           => $revoked,
            'expired'           => $expired,
            'pushed'            => $pushed,
            'repushed'          => $repushed,
            'failed'            => $failed,
            'revoked_no_domain' => $revokedNoDomain,
            'errors'            => array_slice($errors, 0, 10),
            'push_failures'     => array_slice($pushFailures, 0, 10),
        ]]);
    }
}
