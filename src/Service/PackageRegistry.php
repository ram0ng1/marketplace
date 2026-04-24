<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Flarum\User\User;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * Monta o packages.json que o Composer consome para um usuário autenticado.
 * Lista todos os produtos digitais pagos pelo usuário que tenham `package_name`
 * configurado, na versão corrente do DigitalProduct.
 */
class PackageRegistry
{
    public function __construct(
        protected Config $config,
        protected Paths $paths,
    ) {}

    /**
     * Retorna itens comprados pelo usuário que são "pacotes Composer".
     *
     * @return \Illuminate\Support\Collection<OrderItem>
     */
    public function itemsForUser(User $user)
    {
        // 1) Pedidos one-time pagos — acesso perpétuo
        $oneTime = OrderItem::with('order', 'product.digital')
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $user->id)
                ->where('payment_status', 'paid'))
            ->where('product_type', 'digital')
            ->whereHas('product', fn ($q) => $q
                ->whereNotNull('package_name')
                ->where(function ($w) {
                    $w->where('billing_cycle', 'one_time')->orWhereNull('billing_cycle');
                }))
            ->get();

        // 2) Subscriptions ativas (ou em grace) — acesso enquanto paga
        $activeStatuses = [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES];
        $subs = Subscription::with('product.digital')
            ->where('user_id', $user->id)
            ->whereIn('status', $activeStatuses)
            ->whereHas('product', fn ($q) => $q->whereNotNull('package_name'))
            ->get();

        // Para cada subscription ativa, construímos um OrderItem "virtual"
        // reaproveitando o item original do pedido que criou essa sub. Se
        // não existir item, geramos um stub compatível com o uso em registry.
        $subItems = $subs->map(function (Subscription $sub) {
            if ($sub->order_id) {
                $orderItem = OrderItem::with('order', 'product.digital')
                    ->where('order_id', $sub->order_id)
                    ->where('product_id', $sub->product_id)
                    ->first();
                if ($orderItem) return $orderItem;
            }
            // Stub quando não temos order_item persistido (edge-case)
            $stub = new OrderItem([
                'order_id'     => $sub->order_id,
                'product_id'   => $sub->product_id,
                'product_type' => 'digital',
                'quantity'     => 1,
                'price'        => 0,
            ]);
            $stub->id = $sub->id * -1; // id negativo pra não colidir com items reais
            $stub->created_at = $sub->started_at;
            $stub->setRelation('product', $sub->product);
            return $stub;
        });

        // Merge e deduplica por package_name, preferindo o mais novo
        return $oneTime->merge($subItems)
            ->filter(fn ($it) => $it->product?->package_name)
            ->groupBy(fn ($it) => $it->product->package_name)
            ->map(fn ($group) => $group->sortByDesc('id')->first())
            ->values();
    }

    /**
     * Gera o payload packages.json no formato Composer v1 "inline packages".
     * Funciona com Composer 1.x e 2.x sem configuração extra.
     */
    public function buildPackagesJson(User $user): array
    {
        $packages = [];

        foreach ($this->itemsForUser($user) as $item) {
            $product = $item->product;
            $digital = $product?->digital;
            if (! $product || ! $digital || ! $product->package_name) continue;

            $version = $digital->version ?: '0.0.0';
            $packageName = $product->package_name;
            $filePath = $this->paths->storage . '/marketplace/digital/' . basename($digital->file_path);
            if (! is_file($filePath)) continue;

            $shasum = sha1_file($filePath);
            $downloadUrl = $this->downloadUrl($item->id);

            $packages[$packageName][$version] = [
                'name'    => $packageName,
                'version' => $version,
                'type'    => $this->detectComposerType($filePath) ?: 'library',
                'dist'    => [
                    'type'   => 'zip',
                    'url'    => $downloadUrl,
                    'shasum' => $shasum,
                ],
                'time'    => $digital->version_updated_at?->toIso8601String() ?? $item->created_at?->toIso8601String(),
            ];

            // Merge composer.json embutido no ZIP para preservar require/require-dev/autoload
            $embedded = $this->readComposerJson($filePath);
            if ($embedded) {
                foreach (['require', 'require-dev', 'autoload', 'autoload-dev', 'extra', 'description', 'keywords', 'license', 'authors'] as $k) {
                    if (isset($embedded[$k])) {
                        $packages[$packageName][$version][$k] = $embedded[$k];
                    }
                }
                if (isset($embedded['type'])) {
                    $packages[$packageName][$version]['type'] = $embedded['type'];
                }
            }
        }

        return ['packages' => $packages];
    }

    /**
     * URL absoluta para baixar o ZIP de um OrderItem específico.
     * Usamos o forum URL configurado no Flarum.
     */
    protected function downloadUrl(int $orderItemId): string
    {
        $base = rtrim((string) $this->config->url(), '/');
        return $base . '/api/marketplace/composer/download/' . $orderItemId . '.zip';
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

        // Tenta no topo e também dentro de um único diretório wrapper
        $candidates = ['composer.json'];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            // aceita "pasta/composer.json" quando está 1 nível fundo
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
}
