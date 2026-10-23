<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Flarum\User\User;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

class PackageRegistry
{
    /**
     * Tipos de pacote que o marketplace serve. O `type` do composer.json é
     * controlado pelo vendedor e dirige execução no `composer require/update`
     * do comprador: `composer-plugin`/`composer-installer` (e variantes
     * `*-plugin`) rodam o `activate()` da classe em `extra.class` ANTES de
     * qualquer runtime, inclusive em CI com segredos. Tudo fora desta allowlist
     * vira `library` (inerte na instalação).
     */
    private const ALLOWED_PACKAGE_TYPES = ['library', 'metapackage'];

    /** Chaves de `extra` que dirigem instaladores/plugins (neutralizadas). */
    private const UNSAFE_EXTRA_KEYS = ['class', 'plugin-modifies-downloads', 'plugin-modifies-install-path'];

    public function __construct(
        protected Config $config,
        protected Paths $paths,
        protected FilesystemFactory $filesystem,
    ) {}

    /**
     * Devolve todos os order items do usuário elegíveis a download via Composer
     * (one-time pagos + assinaturas vigentes ou em graça).
     *
     * @return \Illuminate\Support\Collection<OrderItem>
     */
    public function itemsForUser(User $user)
    {
        $oneTime = OrderItem::with('order', 'product.digital')
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $user->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->whereNull('license_revoked_at')
            ->where('product_type', 'digital')
            ->whereHas('product', fn ($q) => $q
                ->whereNotNull('package_name')
                ->where(function ($w) {
                    $w->where('billing_cycle', 'one_time')->orWhereNull('billing_cycle');
                }))
            ->get();

        $activeStatuses = [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES];
        $subs = Subscription::with('product.digital')
            ->where('user_id', $user->id)
            ->whereIn('status', $activeStatuses)
            ->whereHas('product', fn ($q) => $q->whereNotNull('package_name'))
            ->get();

        $subItems = $this->resolveSubscriptionItems($subs);

        return $oneTime->merge($subItems)
            ->filter(fn ($it) => $it->product?->package_name)
            ->groupBy(fn ($it) => $it->product->package_name)
            ->map(fn ($group) => $group->sortByDesc('id')->first())
            ->values();
    }

    /**
     * Mesma regra de `itemsForUser()` (pacotes distintos por `package_name`),
     * mas contada direto no banco: o card do hub só precisa do número, sem
     * hidratar pedidos, produtos e versões.
     */
    public function countForUser(User $user): int
    {
        $purchased = OrderItem::query()->toBase()
            ->join('marketplace_products', 'marketplace_products.id', '=', 'marketplace_order_items.product_id')
            ->select('marketplace_products.package_name')
            ->whereNotNull('marketplace_products.package_name')
            ->where(fn ($b) => $b
                ->where('marketplace_products.billing_cycle', 'one_time')
                ->orWhereNull('marketplace_products.billing_cycle'))
            ->whereNull('marketplace_order_items.license_revoked_at')
            ->where('marketplace_order_items.product_type', 'digital')
            ->whereIn('marketplace_order_items.order_id', Order::query()->toBase()
                ->select('id')
                ->where('user_id', $user->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']));

        $subscribed = Subscription::query()->toBase()
            ->join('marketplace_products', 'marketplace_products.id', '=', 'marketplace_subscriptions.product_id')
            ->select('marketplace_products.package_name')
            ->whereNotNull('marketplace_products.package_name')
            ->where('marketplace_subscriptions.user_id', $user->id)
            ->whereIn('marketplace_subscriptions.status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
            ->whereExists(fn ($q) => $q
                ->selectRaw('1')
                ->from('marketplace_order_items')
                ->whereColumn('marketplace_order_items.order_id', 'marketplace_subscriptions.order_id')
                ->whereColumn('marketplace_order_items.product_id', 'marketplace_subscriptions.product_id'));

        return $purchased->newQuery()
            ->fromSub($purchased->union($subscribed), 'packages')
            ->count();
    }

    /**
     * Resolve em UMA query os OrderItem cobertos pelas assinaturas ativas.
     *
     * Antes: `->map(fn(Sub) => OrderItem::where(order_id)->where(product_id)->first())`
     * disparava N queries (uma por assinatura). Agora batch-load via
     * `whereIn(order_id)` e match em memória pelo par `(order_id, product_id)`.
     *
     * @param \Illuminate\Support\Collection<int,Subscription> $subs
     * @return \Illuminate\Support\Collection<int,OrderItem>
     */
    protected function resolveSubscriptionItems($subs)
    {
        $orderIds = $subs->pluck('order_id')->filter()->unique()->values();
        if ($orderIds->isEmpty()) {
            return collect();
        }

        $items = OrderItem::with('order', 'product.digital')
            ->whereIn('order_id', $orderIds)
            ->get()
            ->keyBy(fn (OrderItem $it) => $it->order_id . ':' . $it->product_id);

        return $subs->map(function (Subscription $sub) use ($items) {
            if (! $sub->order_id) return null;
            return $items->get($sub->order_id . ':' . $sub->product_id);
        })->filter();
    }

    /**
     * Gera o payload packages.json no formato Composer v1 "inline packages".
     * Funciona com Composer 1.x e 2.x sem configuração extra.
     */
    public function buildPackagesJson(User $user): array
    {
        $packages = [];
        $items = $this->itemsForUser($user);
        $versionsByProduct = $this->loadVersionsForItems($items);

        foreach ($items as $item) {
            $product = $item->product;
            if (! $product || ! $product->package_name) continue;
            $packageName = $product->package_name;

            $versions = $versionsByProduct->get($product->id, collect());

            if ($versions->isEmpty() && $product->digital) {
                $versions = collect([(object) [
                    'version'           => $product->digital->version ?: '0.0.0',
                    'file_path'         => $product->digital->file_path,
                    'released_at'       => $product->digital->version_updated_at,
                    'changelog'         => $product->digital->changelog,
                    'original_filename' => $product->digital->original_filename,
                ]]);
            }

            $storageDir = $this->filesystem->disk('marketplace-private')->path('digital');

            foreach ($versions as $v) {
                $filePath = $storageDir . '/' . basename($v->file_path);
                if (! is_file($filePath)) continue;

                $version = $v->version ?: '0.0.0';
                $downloadUrl = $this->downloadUrl($item->id, $version);

                $packages[$packageName][$version] = [
                    'name'    => $packageName,
                    'version' => $version,
                    'type'    => $this->sanitizePackageType($this->detectComposerType($filePath)),
                    'dist'    => [
                        'type' => 'zip',
                        'url'  => $downloadUrl,
                    ],
                    'time'    => $v->released_at instanceof \DateTimeInterface
                        ? $v->released_at->format(DATE_ATOM)
                        : ($item->created_at?->toIso8601String() ?? null),
                ];

                $embedded = $this->readComposerJson($filePath);
                if ($embedded) {
                    foreach (['require', 'require-dev', 'autoload', 'autoload-dev', 'extra', 'description', 'keywords', 'license', 'authors'] as $k) {
                        if (isset($embedded[$k])) {
                            $packages[$packageName][$version][$k] = match ($k) {
                                'extra' => $this->sanitizeExtra($embedded[$k]),
                                'autoload', 'autoload-dev' => $this->sanitizeAutoload($embedded[$k]),
                                default => $embedded[$k],
                            };
                        }
                    }
                    // O `type` do vendedor passa pela allowlist: nunca servimos
                    // um pacote como plugin/installer (execução no composer do
                    // comprador).
                    if (isset($embedded['type'])) {
                        $packages[$packageName][$version]['type'] = $this->sanitizePackageType((string) $embedded['type']);
                    }
                }
            }
        }

        return ['packages' => $packages];
    }

    /**
     * Batch-load todas as versões de produtos cobertos por `$items` numa
     * única query (evita N+1 contra `marketplace_digital_versions`).
     *
     * @param \Illuminate\Support\Collection<int,OrderItem> $items
     * @return \Illuminate\Support\Collection<int,\Illuminate\Support\Collection<int,DigitalVersion>>
     */
    protected function loadVersionsForItems($items)
    {
        $productIds = $items
            ->map(fn ($it) => $it->product?->id)
            ->filter()
            ->unique()
            ->values();
        if ($productIds->isEmpty()) {
            return collect();
        }
        return DigitalVersion::whereIn('product_id', $productIds)
            ->orderBy('released_at')
            ->get()
            ->groupBy('product_id');
    }

    protected function downloadUrl(int $orderItemId, ?string $version = null): string
    {
        $base = rtrim((string) $this->config->url(), '/');
        $url = $base . '/api/marketplace/composer/download/' . $orderItemId;
        if ($version !== null && $version !== '') {
            $url .= '?v=' . urlencode($version);
        }
        return $url;
    }

    /**
     * Se o ZIP contém um composer.json raiz, retorna o array decodificado.
     * Caso contrário, null.
     */
    protected function readComposerJson(string $zipPath): ?array
    {
        if (! class_exists(\ZipArchive::class)) return null;

        $zip = new \ZipArchive();
        if ($zip->open($zipPath) !== true) return null;

        $candidates = ['composer.json'];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if (substr_count($name, '/') === 1 && str_ends_with($name, '/composer.json')) {
                $candidates[] = $name;
            }
        }

        foreach ($candidates as $candidate) {
            $content = $zip->getFromName($candidate);
            if ($content !== false) {
                $decoded = json_decode($content, true);
                $zip->close();
                return is_array($decoded) ? $decoded : null;
            }
        }

        $zip->close();
        return null;
    }

    protected function detectComposerType(string $zipPath): ?string
    {
        $data = $this->readComposerJson($zipPath);
        return $data['type'] ?? null;
    }

    /**
     * Coage o `type` do vendedor para a allowlist; qualquer outro valor
     * (incluindo `composer-plugin`, `composer-installer` e `*-plugin`) cai em
     * `library`, inerte na instalação do comprador.
     */
    protected function sanitizePackageType(?string $type): string
    {
        return in_array($type, self::ALLOWED_PACKAGE_TYPES, true) ? $type : 'library';
    }

    /**
     * Remove de `extra` as chaves que dirigem instaladores/plugins. Como o
     * `type` já é forçado a `library`, o `extra.class` seria inerte, mas tirá-lo
     * evita anunciar um entrypoint de plugin (defesa em profundidade).
     *
     * @param mixed $extra
     * @return mixed
     */
    protected function sanitizeExtra($extra)
    {
        if (! is_array($extra)) {
            return $extra;
        }
        foreach (self::UNSAFE_EXTRA_KEYS as $k) {
            unset($extra[$k]);
        }

        return $extra;
    }

    /**
     * Remove `autoload.files`/`autoload-dev.files` do composer.json do vendedor
     * antes de servir: o autoloader do comprador inclui esses arquivos em TODO
     * boot da app (execução de PHP do vendedor antes de qualquer uso da lib),
     * driblando a allowlist de `type`. `psr-4`/`psr-0`/`classmap` apenas
     * registram caminhos (carregamento preguiçoso por classe) e são preservados.
     *
     * @param mixed $autoload
     * @return mixed
     */
    protected function sanitizeAutoload($autoload)
    {
        if (! is_array($autoload)) {
            return $autoload;
        }
        foreach (array_keys($autoload) as $k) {
            if (strcasecmp((string) $k, 'files') === 0) {
                unset($autoload[$k]);
            }
        }

        return $autoload;
    }
}
