<?php
/**
 * Concurrency test for the digital-pool claim race.
 * Boots the live Flarum container, creates two synthetic order items pointing
 * at the same pool product, and fires AssetClaimer::claimForOrderItem twice in
 * parallel processes. Exactly one must win the last asset; the other gets null.
 *
 * Usage:
 *   php pool-race.php prepare <product_id>   -> creates 2 order items, prints their ids
 *   php pool-race.php claim   <order_item_id> -> claims for one item, prints result
 *   php pool-race.php cleanup <id1> <id2>     -> releases claims + deletes the synthetic items
 */

require __DIR__ . '/../../../../vendor/autoload.php';

use Flarum\Foundation\Site;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\Service\AssetClaimer;

$base = realpath(__DIR__ . '/../../../../');
$site = Site::fromPaths([
    'base'    => $base,
    'public'  => $base . '/public',
    'storage' => $base . '/storage',
    'vendor'  => $base . '/vendor',
]);
$app = $site->bootApp();
$container = $app->getContainer();
\Illuminate\Database\Eloquent\Model::setConnectionResolver($container->make('Illuminate\Database\ConnectionResolverInterface'));

$cmd = $argv[1] ?? '';

if ($cmd === 'prepare') {
    $productId = (int) ($argv[2] ?? 0);
    $ids = [];
    for ($i = 0; $i < 2; $i++) {
        $oi = new OrderItem();
        $oi->order_id = 17; // reuse an existing paid order shell; race only touches assets
        $oi->product_id = $productId;
        $oi->product_name = '[E2E race] pool';
        $oi->product_type = 'digital';
        $oi->quantity = 1;
        $oi->price = 0;
        $oi->download_count = 0;
        $oi->download_limit = 5;
        $oi->save();
        $ids[] = (int) $oi->id;
    }
    echo implode(' ', $ids) . "\n";
    exit(0);
}

if ($cmd === 'claim') {
    $itemId = (int) ($argv[2] ?? 0);
    $item = OrderItem::find($itemId);
    if (! $item) { fwrite(STDERR, "item $itemId not found\n"); exit(2); }
    /** @var AssetClaimer $claimer */
    $claimer = $container->make(AssetClaimer::class);
    $asset = $claimer->claimForOrderItem($item);
    echo json_encode([
        'order_item_id' => $itemId,
        'won'           => $asset !== null,
        'asset_id'      => $asset?->id,
    ]) . "\n";
    exit(0);
}

if ($cmd === 'cleanup') {
    $id1 = (int) ($argv[2] ?? 0);
    $id2 = (int) ($argv[3] ?? 0);
    DigitalAsset::whereIn('claimed_by_order_item_id', [$id1, $id2])->update([
        'claimed_by_order_item_id' => null,
        'claimed_at' => null,
        'download_token' => null,
    ]);
    OrderItem::whereIn('id', [$id1, $id2])->delete();
    echo "cleaned\n";
    exit(0);
}

fwrite(STDERR, "unknown command\n");
exit(1);
