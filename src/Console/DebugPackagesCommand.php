<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Flarum\User\User;
use Ramon\Marketplace\Service\PackageRegistry;
use Ramon\Marketplace\Subscription;
use Symfony\Component\Console\Input\InputArgument;

/**
 * php flarum marketplace:debug-packages {user_id}
 * Imprime o payload que /my/packages retornaria para o usuário informado.
 */
class DebugPackagesCommand extends AbstractCommand
{
    public function __construct(protected PackageRegistry $registry)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:debug-packages')
            ->addArgument('user_id', InputArgument::REQUIRED)
            ->setDescription('Dump do payload /my/packages para debug.');
    }

    protected function fire(): int
    {
        $userId = (int) $this->input->getArgument('user_id');
        $user = User::find($userId);
        if (! $user) {
            $this->error('user not found');
            return 1;
        }

        $subs = Subscription::with('product')
            ->where('user_id', $user->id)
            ->whereIn('status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
            ->get()
            ->keyBy('product_id');

        $this->info('Subscriptions hit by keyBy:');
        foreach ($subs as $productId => $sub) {
            $this->info(sprintf(
                '  product#%d → sub#%d status=%s revoked=%s key=%s',
                $productId,
                $sub->id,
                $sub->status,
                $sub->license_revoked_at ?? 'null',
                $sub->license_key ?? 'null'
            ));
        }

        $items = $this->registry->itemsForUser($user);
        $this->info('Registry items:');
        foreach ($items as $it) {
            $sub = $subs[$it->product_id] ?? null;
            $this->info(sprintf(
                '  item#%d product=%d(%s) sub_found=%s sub_revoked=%s',
                $it->id,
                $it->product_id,
                $it->product?->package_name ?? '?',
                $sub ? 'yes#' . $sub->id : 'no',
                $sub && $sub->license_revoked_at ? $sub->license_revoked_at : 'n/a'
            ));
        }

        return 0;
    }
}
