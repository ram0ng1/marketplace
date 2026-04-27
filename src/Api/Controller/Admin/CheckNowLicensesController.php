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
        $rechecked = 0; // pushes de force-recheck pra refrescar telemetria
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
                    $pushed += $this->notifier->notifyRevokedAll($sub, $status);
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
            $pushed += $this->notifier->notifyRevokedAll($sub, 'expired');
        }

        // 3) REPUSH — reenvia o aviso pra TODAS as licenças revogadas que
        //    têm pelo menos um domínio autorizado registrado.
        // Camada 5: usa marketplace_license_domains (multi-domain) em vez
        // do campo legacy `license_domain`. Faz push pra TODOS os domínios
        // autorizados de cada licença (o cliente pode ter ativado em até N
        // servidores — cada um precisa do aviso).
        $pushFailures = [];

        // Coleta as license_keys que têm domínios registrados (qualquer um).
        $keysWithDomains = LicenseDomain::where('blocked', false)
            ->distinct()
            ->pluck('license_key')
            ->all();

        // Subs revogadas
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

        // OrderItems revogados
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

        // Licenças revogadas SEM nenhum domínio registrado (não dá pra pushar).
        // Conta as keys revogadas que NÃO estão em $keysWithDomains.
        $revokedNoDomain = Subscription::whereNotNull('license_revoked_at')
                ->whereNotNull('license_key')
                ->whereNotIn('license_key', $keysWithDomains)
                ->count()
            + OrderItem::whereNotNull('license_revoked_at')
                ->whereNotNull('license_key')
                ->whereNotIn('license_key', $keysWithDomains)
                ->count();

        // 4) FORCE-RECHECK das licenças ATIVAS — força clientes a apagar
        //    cache local + chamar /license/check imediato. Resultado: a
        //    telemetria do servidor é refrescada AGORA, sem esperar TTL
        //    natural (24h normal / 6h SaaS). Push é síncrono no cliente
        //    (ele faz o callRemote dentro do handler), então a próxima
        //    request deste endpoint vai ver telemetria atualizada.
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
