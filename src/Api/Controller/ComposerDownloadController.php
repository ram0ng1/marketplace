<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\TextResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * GET /api/marketplace/composer/download/{orderItem}.zip
 * Serve o ZIP do pacote para o Composer. HTTP Basic auth.
 * Diferente do DownloadDigitalController (usado pela interface humana),
 * este endpoint NÃO incrementa download_count nem aplica download_limit —
 * o Composer baixa várias vezes e não faria sentido contar.
 */
class ComposerDownloadController implements RequestHandlerInterface
{
    public function __construct(
        protected Paths $paths,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $token = ComposerAuth::resolveToken($request);
        if (! $token) {
            return new TextResponse('Unauthorized', 401, [
                'WWW-Authenticate' => 'Basic realm="Marketplace Composer"',
            ]);
        }

        $id = (int) ($request->getQueryParams()['orderItem'] ?? 0);
        $item = OrderItem::with('order', 'product.digital')->find($id);
        if (! $item) {
            $this->logger->warning('[marketplace] composer download: orderItem not found', [
                'order_item_id' => $id,
                'token_user_id' => $token->user_id,
            ]);
            return new TextResponse('OrderItem #'.$id.' not found', 404);
        }

        if ($item->order?->user_id !== $token->user_id) {
            $this->logger->warning('[marketplace] composer download: ownership mismatch', [
                'order_item_id'    => $id,
                'order_user_id'    => $item->order?->user_id,
                'token_user_id'    => $token->user_id,
            ]);
            return new TextResponse('Forbidden', 403);
        }
        if ($item->order->payment_status !== 'paid') {
            $this->logger->info('[marketplace] composer download: order not paid', [
                'order_item_id'  => $id,
                'payment_status' => $item->order->payment_status,
            ]);
            return new TextResponse('Payment required', 402);
        }
        if ($item->product_type !== 'digital' || ! $item->product?->digital || ! $item->product->package_name) {
            $this->logger->info('[marketplace] composer download: not a composer package', [
                'order_item_id' => $id,
                'product_type'  => $item->product_type,
                'has_digital'   => $item->product?->digital ? true : false,
                'package_name'  => $item->product?->package_name,
            ]);
            return new TextResponse('Not a package', 422);
        }

        // Se o produto é assinatura, verifica se o usuário tem uma sub ativa.
        // Isso garante que clientes com sub cancelada percam acesso mesmo se
        // tiverem a URL de download cacheada.
        if ($item->product->isSubscription()) {
            $active = Subscription::where('user_id', $token->user_id)
                ->where('product_id', $item->product_id)
                ->whereIn('status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
                ->exists();
            if (! $active) {
                $this->logger->info('[marketplace] composer download: subscription inactive', [
                    'order_item_id' => $id,
                    'product_id'    => $item->product_id,
                    'user_id'       => $token->user_id,
                ]);
                return new TextResponse('Subscription inactive', 402);
            }
        }

        $storageDir = $this->paths->storage . '/marketplace/digital';

        // Se houver ?v=X.Y.Z, tenta servir essa versão específica do histórico
        $requestedVersion = (string) ($request->getQueryParams()['v'] ?? '');
        $filePath = null;
        if ($requestedVersion !== '') {
            $v = DigitalVersion::where('product_id', $item->product_id)
                ->where('version', $requestedVersion)
                ->first();
            if ($v) {
                $filePath = $storageDir . '/' . basename($v->file_path);
            }
        }
        // Fallback: versão corrente do DigitalProduct
        if (! $filePath || ! is_file($filePath)) {
            $current = (string) ($item->product->digital->file_path ?? '');
            $filePath = $current !== '' ? $storageDir . '/' . basename($current) : null;
        }

        if (! $filePath || ! is_file($filePath)) {
            $this->logger->warning('[marketplace] composer download: file missing on disk', [
                'order_item_id'     => $id,
                'requested_version' => $requestedVersion,
                'expected_path'     => $filePath,
                'product_id'        => $item->product_id,
                'storage_dir'       => $storageDir,
            ]);
            return new TextResponse('File missing on server', 500);
        }

        // ── Per-customer license injection + obfuscação ─────────────
        // Resolve a license_key específica deste cliente (vem da
        // Subscription ativa OU do OrderItem one-time) e gera um ZIP
        // personalizado: edita .marketplace/license.php substituindo
        // {{LICENSE_KEY}} pela chave real, depois ofusca via base64-eval.
        // Cache por (orderItem, license_key hash) — invalidado quando
        // a chave muda (revoga + regenera).
        $licenseKey = $this->resolveLicenseKey($item);
        if ($licenseKey) {
            $personalized = $this->buildPersonalizedZip($filePath, $licenseKey, $item);
            if ($personalized && is_file($personalized)) {
                $filePath = $personalized;
            }
        }

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new TextResponse('File unreadable', 500);
        $stream = new Stream($fh);
        $filename = basename($item->product->digital->original_filename ?: $filePath);
        $safe = preg_replace('/[\r\n"]+/', '', $filename) ?: 'package.zip';

        return new Response($stream, 200, [
            'Content-Type'        => 'application/zip',
            'Content-Length'      => (string) filesize($filePath),
            'Content-Disposition' => 'attachment; filename="' . $safe . '"',
            'Cache-Control'       => 'private, no-store',
        ]);
    }

    /**
     * Resolve a license_key correta pra este download. Para produtos de
     * assinatura, vem da Subscription ativa do usuário. Para one-time,
     * vem do próprio OrderItem.
     */
    protected function resolveLicenseKey(OrderItem $item): ?string
    {
        if ($item->product?->isSubscription()) {
            $sub = Subscription::where('user_id', $item->order->user_id)
                ->where('product_id', $item->product_id)
                ->whereIn('status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
                ->whereNull('license_revoked_at')
                ->first();
            return $sub?->license_key;
        }
        return $item->license_key;
    }

    /**
     * Cria (ou reusa do cache) um ZIP personalizado com a chave do
     * cliente embutida e ofuscada. Cache fica em
     * `storage/marketplace/personalized/<order_item>_<key_hash>.zip`.
     */
    protected function buildPersonalizedZip(string $sourceZip, string $licenseKey, OrderItem $item): ?string
    {
        $cacheDir = $this->paths->storage . '/marketplace/personalized';
        if (! is_dir($cacheDir)) @mkdir($cacheDir, 0775, true);

        // Hash inclui mtime do source para invalidar quando admin sobe
        // nova versão do ZIP no produto.
        $cacheKey = hash('sha256', $item->id . '|' . $licenseKey . '|' . filemtime($sourceZip));
        $cached = $cacheDir . '/' . substr($cacheKey, 0, 32) . '.zip';
        if (is_file($cached)) return $cached;

        // Copia source pro cache, depois edita IN PLACE.
        if (! @copy($sourceZip, $cached)) return null;

        $zip = new \ZipArchive();
        if ($zip->open($cached) !== true) {
            @unlink($cached);
            return null;
        }

        // Procura o license.php em qualquer subdir (alguns ZIPs têm
        // wrapper-dir/.marketplace/license.php; outros, /.marketplace/...).
        $licenseEntry = null;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if ($name && str_ends_with($name, '.marketplace/license.php')) {
                $licenseEntry = $name;
                break;
            }
        }

        if ($licenseEntry !== null) {
            $original = $zip->getFromName($licenseEntry);
            if (is_string($original) && $original !== '') {
                $injected = str_replace('{{LICENSE_KEY}}', addslashes($licenseKey), $original);
                $obfuscated = $this->obfuscate($injected);
                $zip->deleteName($licenseEntry);
                $zip->addFromString($licenseEntry, $obfuscated);
            }
        }

        $zip->close();
        return $cached;
    }

    /**
     * Obfuscação multi-camada do license.php. Não é criptografia
     * — atacante que ler o loader consegue extrair. Mas combinado com
     * domain-lock no /license/check, a chave extraída só funciona no
     * domínio onde já foi registrada (qualquer outro = revogação).
     *
     * Camadas (cada uma simples, combinadas sobem o custo):
     *   1. PHP source minificado.
     *   2. XOR com chave random (32 bytes, ÚNICA por download).
     *   3. Resultado em base64.
     *   4. Loader gerado com nomes de variáveis randomizados — cada
     *      download tem um loader literalmente diferente, então
     *      ferramentas automatizadas não casam por padrão fixo.
     *   5. Chave XOR fragmentada em 4 pedaços base64 — `grep -E
     *      "[A-Za-z0-9+/=]{50,}"` no servidor do cliente não acha a
     *      chave inteira de uma vez.
     */
    protected function obfuscate(string $php): string
    {
        $body = preg_replace('/^\s*<\?php\s*/i', '', $php, 1) ?? $php;

        // Chave XOR aleatória de 32 bytes — diferente a cada download.
        $xorKey = random_bytes(32);

        // XOR + base64 do payload completo
        $encoded = base64_encode($this->xorString($body, $xorKey));

        // Fragmenta a chave XOR em 4 pedaços base64-encoded
        $chunks = str_split($xorKey, 8);
        $keyVars = array_map('base64_encode', $chunks);

        // Mangling: nomes de vars pseudo-aleatórios — per-download mutation.
        $rand = fn() => '$' . substr(str_shuffle('abcdefghijklmnopqrstuvwxyz'), 0, 6);
        [$v1, $v2, $v3, $v4, $v5, $v6, $v7] = [$rand(), $rand(), $rand(), $rand(), $rand(), $rand(), $rand()];

        // Loader: reagrupa chave → decodifica payload → XOR → eval.
        $loader = "{$v1}=base64_decode('{$keyVars[0]}');"
                . "{$v2}=base64_decode('{$keyVars[1]}');"
                . "{$v3}=base64_decode('{$keyVars[2]}');"
                . "{$v4}=base64_decode('{$keyVars[3]}');"
                . "{$v5}={$v1}.{$v2}.{$v3}.{$v4};"
                . "{$v6}=base64_decode('{$encoded}');"
                . "{$v7}='';"
                . "for(\$i=0;\$i<strlen({$v6});\$i++){"
                .     "{$v7}.={$v6}[\$i]^{$v5}[\$i%32];"
                . "}"
                . "eval({$v7});";

        return "<?php\n"
            . "/* @marketplace-license — DO NOT EDIT — chave atrelada ao DOMÍNIO ativado. Mover/extrair invalida. Reinstale o pacote para trocar a chave. */\n"
            . $loader . "\n";
    }

    /** XOR byte-a-byte (chave repete em loop). */
    protected function xorString(string $data, string $key): string
    {
        $out = '';
        $kl = strlen($key);
        for ($i = 0, $l = strlen($data); $i < $l; $i++) {
            $out .= $data[$i] ^ $key[$i % $kl];
        }
        return $out;
    }
}
