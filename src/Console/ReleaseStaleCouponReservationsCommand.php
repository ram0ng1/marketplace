<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\CouponService;
use Symfony\Component\Console\Input\InputOption;

/**
 * Libera reservas de cupom presas em pedidos que nunca saíram do estado
 * pendente. O `CouponService::tryReserve()` incrementa `pending_reservations`
 * no início do checkout; normalmente esse contador só é liberado quando a
 * Stripe envia `checkout.session.expired` (tratado em
 * {@see \Ramon\Marketplace\Service\Stripe\Handler\CheckoutFulfillmentHandler::handleFailed}).
 *
 * Se esse webhook nunca chega (sessão abandonada, webhook perdido), a reserva
 * fica presa para sempre e encolhe a disponibilidade de um cupom limitado.
 * Este comando varre pedidos ainda pendentes/não pagos mais velhos que a TTL
 * da sessão de checkout (default: 2h) e libera a reserva.
 *
 * Idempotente: a transição pendente -> cancelado é um UPDATE condicional
 * atômico (só afeta o pedido se ele AINDA estiver pendente), então apenas o
 * primeiro run que "vence" a linha libera a reserva; execuções seguintes não
 * reencontram o pedido. O decremento em `releaseReservation()` é limitado a
 * `pending_reservations > 0`, nunca ficando negativo.
 */
class ReleaseStaleCouponReservationsCommand extends AbstractCommand
{
    /** Estados de pagamento considerados "ainda pendentes" (não finalizados). */
    protected const PENDING_STATUSES = ['pending', 'unpaid'];

    public function __construct(
        protected CouponService $coupons,
        protected LoggerInterface $logger,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:release-stale-coupon-reservations')
            ->setDescription('Libera reservas de cupom presas em pedidos pendentes antigos.')
            ->addOption('hours', null, InputOption::VALUE_REQUIRED,
                'Idade mínima do pedido pendente em horas (default: 2).')
            ->addOption('dry-run', null, InputOption::VALUE_NONE,
                'Mostra quantos pedidos seriam liberados sem executar.');
    }

    protected function fire(): int
    {
        $hours = (int) ($this->input->getOption('hours') ?? 2);
        $hours = max(1, min(720, $hours));
        $dryRun = (bool) $this->input->getOption('dry-run');

        $cutoff = Carbon::now()->subHours($hours);

        $query = Order::query()
            ->whereIn('payment_status', self::PENDING_STATUSES)
            ->whereNotNull('coupon_code')
            ->where('coupon_code', '!=', '')
            ->where('created_at', '<', $cutoff);

        if ($dryRun) {
            $count = (clone $query)->count();
            $this->info(sprintf(
                '[dry-run] %d pedidos pendentes com cupom mais velhos que %dh teriam a reserva liberada (cutoff: %s).',
                $count, $hours, $cutoff->toIso8601String()
            ));
            return 0;
        }

        $released = 0;
        (clone $query)->chunkById(100, function ($orders) use (&$released) {
            foreach ($orders as $order) {
                $claimed = Order::query()
                    ->where('id', $order->id)
                    ->whereIn('payment_status', self::PENDING_STATUSES)
                    ->update([
                        'payment_status' => 'failed',
                        'status'         => 'Cancelled',
                        'cancelled_at'   => Carbon::now(),
                    ]);

                if ($claimed === 0) {
                    continue;
                }

                $coupon = Coupon::query()->where('code', strtoupper((string) $order->coupon_code))->first();
                if ($coupon) {
                    $this->coupons->releaseReservation($coupon);
                }
                $released++;
            }
        });

        $msg = sprintf('Marketplace: %d reservas de cupom liberadas (pendentes > %dh).', $released, $hours);
        $this->info($msg);
        $this->logger->info('[marketplace] ' . $msg);
        return 0;
    }
}
