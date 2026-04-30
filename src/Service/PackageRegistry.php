<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Flarum\User\User;
use Ramon\Marketplace\DigitalVersion;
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
        // 1) Pedidos one-time pagos — acesso perpétuo (enquanto não cancelado)
        // Ordens Cancelled/Refunded somem do packages.json — composer update
        // do cliente para de listar o pacote e a próxima sync falha.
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

        // 2) Subscriptions ativas (ou em grace) — acesso enquanto paga
        $activeStatuses = [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES];
        $subs = Subscription::with('product.digital')
            ->where('user_id', $user->id)
            ->whereIn('status', $activeStatuses)
            ->whereHas('product', fn ($q) => $q->whereNotNull('package_name'))
            ->get();

        // Para cada subscription ativa, busca o OrderItem original do pedido
        // que criou a sub. Sem OrderItem real, NÃO podemos gerar URL de
        // download — a rota Composer aceita só id [0-9]+ e stub com id
        // negativo daria 404 no roteador. Subs sem item são puladas e
        // logadas pra investigação.
        $subItems = $subs->map(function (Subscription $sub) {
            if (! $sub->order_id) return null;
            return OrderItem::with('order', 'product.digital')
                ->where('order_id', $sub->order_id)
                ->where('product_id', $sub->product_id)
                ->first();
        })->filter(); // remove nulls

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
            if (! $product || ! $product->package_name) continue;
            $packageName = $product->package_name;

            // Busca TODAS as versões registradas (histórico). Fallback para o
            // DigitalProduct quando não houver linhas em digital_versions.
            $versions = DigitalVersion::where('product_id', $product->id)
                ->orderBy('released_at')
                ->get();

            if ($versions->isEmpty() && $product->digital) {
                // Compatibilidade com produtos pré-histórico: usa a versão atual
                $versions = collect([(object) [
                    'version'           => $product->digital->version ?: '0.0.0',
                    'file_path'         => $product->digital->file_path,
                    'released_at'       => $product->digital->version_updated_at,
                    'changelog'         => $product->digital->changelog,
                    'original_filename' => $product->digital->original_filename,
                ]]);
            }

            foreach ($versions as $v) {
                $filePath = $this->paths->storage . '/marketplace/digital/' . basename($v->file_path);
                if (! is_file($filePath)) continue;

                $version = $v->version ?: '0.0.0';
                $downloadUrl = $this->downloadUrl($item->id, $version);

                // Sem shasum: o controller serve um ZIP PERSONALIZADO por
                // cliente (license key injetada + obfuscação com random_bytes)
                // — o conteúdo difere a cada download, então o sha1 do
                // arquivo original NUNCA bateria com o que o Composer
                // recebe. Composer aceita dist sem `shasum`.
                $packages[$packageName][$version] = [
                    'name'    => $packageName,
                    'version' => $version,
                    'type'    => $this->detectComposerType($filePath) ?: 'library',
                    'dist'    => [
                        'type' => 'zip',
                        'url'  => $downloadUrl,
                    ],
                    'time'    => $v->released_at instanceof \DateTimeInterface
                        ? $v->released_at->format(DATE_ATOM)
                        : ($item->created_at?->toIso8601String() ?? null),
                ];

                // Merge composer.json embutido no ZIP para preservar require/autoload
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
        }

        return ['packages' => $packages];
    }

    /**
     * URL absoluta para baixar o ZIP de um OrderItem + versão específica.
     * Usamos o forum URL configurado no Flarum.
     *
     * Sem extensão `.zip` no final — alguns servidores web bloqueiam URLs
     * que terminam em `.zip` (proteção contra leech). O `dist.type: zip`
     * no packages.json garante que o Composer trata o stream como ZIP
     * independente da URL.
     */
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
