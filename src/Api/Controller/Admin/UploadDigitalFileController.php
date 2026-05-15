<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Carbon\Carbon;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\ZipPostProcessor;

class UploadDigitalFileController extends AbstractAdminController
{
    /** Cap por arquivo. 512MB cobre theme packs com assets e mantém
     * o teto longe de OOM. ZIPs de extensão Flarum raramente passam 100MB. */
    protected const MAX_BYTES = 512 * 1024 * 1024;

    /** Extensões EXPLICITAMENTE bloqueadas — qualquer coisa que o servidor
     * web possa interpretar/executar. Defesa: mesmo que o arquivo seja
     * servido só via storage privado + nosniff + private download controller,
     * defense-in-depth bloqueia antes de gravar. */
    protected const BLOCKED_EXTS = [
        'php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar', 'pht',
        'htaccess', 'htpasswd', 'cgi', 'pl', 'py',
        'jsp', 'asp', 'aspx', 'sh', 'bat', 'cmd',
    ];

    /** Padrões de MIME bloqueados — defesa em profundidade quando admin
     * renomeia .php pra .zip. `finfo` detecta o conteúdo PHP real. */
    protected const BLOCKED_MIME_PATTERNS = [
        '/php/', '/x-httpd/', '/x-cgi/', '/x-perl/', '/x-shellscript/',
    ];

    public function __construct(
        protected Paths $paths,
        protected ZipPostProcessor $zipProcessor,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::with('digital')->find($id);
        if (! $product) throw new RouteNotFoundException();
        if ($product->type !== 'digital') {
            return new JsonResponse(['error' => 'product_not_digital'], 422);
        }

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file = $files['file'] ?? null;
        if (! $file || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        // Validação de tamanho — null-aware (PSR-7 permite getSize() devolver
        // null em chunked sem Content-Length; sem o `=== null` check, um
        // upload chunked passa direto sem cap).
        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max' => self::MAX_BYTES], 413);
        }

        $original = $file->getClientFilename() ?: 'file.bin';
        $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION) ?: 'bin');

        // Sanitiza extensão — só alfanum, 1-10 chars. Bloqueia
        // path traversal via extension (`file.zip/../config`), nomes
        // exotic, double-extensions (que ficariam separadas com dots).
        if (! preg_match('/\A[a-z0-9]{1,10}\z/', $ext)) {
            return new JsonResponse(['error' => 'invalid_extension', 'ext' => $ext], 422);
        }

        // Deny-list de extensões que o web server pode interpretar/executar.
        // Defense-in-depth — mesmo que o storage seja privado, evita admin
        // slip subir .php pra distribuir.
        if (in_array($ext, self::BLOCKED_EXTS, true)) {
            return new JsonResponse(['error' => 'extension_blocked', 'ext' => $ext], 422);
        }

        $body = (array) $request->getParsedBody();
        $limit = (int) ($body['download_limit'] ?? 5);
        $version = trim((string) ($body['version'] ?? ''));
        $changelog = (string) ($body['changelog'] ?? '');

        $dir = $this->paths->storage . '/marketplace/digital';
        // 0755 (não 0775) — não permite group-write. Em shared hosting,
        // 0775 deixa sibling tenants gravar no diretório.
        if (! is_dir($dir)) mkdir($dir, 0755, true);

        // Detecta MIME REAL via magic bytes ANTES do move (o stream da temp
        // file não fica disponível depois). `getClientMediaType()` vem do
        // header e é forjável.
        $detectedMime = null;
        try {
            $stream = $file->getStream();
            $stream->rewind();
            $head = $stream->read(8192);
            $stream->rewind();
            $detectedMime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: null;
        } catch (\Throwable) {
            $detectedMime = null;
        }

        // Bloqueia .zip que na verdade é .php disfarçado — o conteúdo
        // detectado pelo finfo contém marcadores de PHP/CGI/script.
        // NÃO exige MIME específico por extensão (admin pode subir PDFs,
        // audios, instaladores), só rejeita os perigosos.
        if (is_string($detectedMime)) {
            $mimeLower = strtolower($detectedMime);
            foreach (self::BLOCKED_MIME_PATTERNS as $p) {
                if (preg_match($p, $mimeLower)) {
                    return new JsonResponse([
                        'error' => 'mime_blocked',
                        'detected' => $detectedMime,
                    ], 422);
                }
            }
        }
        $mimeToStore = $detectedMime ?: 'application/octet-stream';

        // Nome server-derived com prefix do product_id pra debug. NUNCA usa
        // getClientFilename() porque é client-controlled.
        $stored = 'dl_' . $product->id . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $file->moveTo($dir . '/' . $stored);
        $fullPath = $dir . '/' . $stored;
        @chmod($fullPath, 0640);

        // Pós-processa TODO ZIP: normaliza paths, remove fontes/dev tooling
        // (js/src, node_modules, .git, *.map, etc.), ofusca PHP e — quando
        // for extensão Composer (package_name setado) — INJETA o validador
        // de licença automaticamente. Passa `package_name` pro stub gerar
        // namespace único + identificar o pacote no /license/check.
        // Sem package_name (snippets, themes, ZIPs avulsos): faz só o
        // limpeza/ofuscação, sem injeção de licença.
        $processing = ['normalized' => false, 'obfuscated_count' => 0, 'license_injected' => false];
        if (strtolower($ext) === 'zip') {
            try {
                $processing = $this->zipProcessor->process(
                    $fullPath,
                    true,
                    $product->package_name ?: null,
                    $product->isSaas()
                );
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] zip post-process failed: ' . $e->getMessage());
            }
        }

        $payload = [
            'file_path'        => $stored,
            'original_filename'=> $original,
            'file_size'        => (int) filesize($fullPath),
            'mime_type'        => $mimeToStore,
            'download_limit'   => max(0, $limit),
        ];
        if ($version !== '') {
            $payload['version'] = $version;
            $payload['version_updated_at'] = Carbon::now();
        }
        if ($changelog !== '') {
            $payload['changelog'] = $changelog;
        }

        $digital = DigitalProduct::updateOrCreate(
            ['product_id' => $product->id],
            $payload
        );

        // Histórico: grava essa versão no repositório de versões para que
        // o Composer possa oferecer múltiplas versões.
        if ($version !== '' && $product->package_name) {
            DigitalVersion::updateOrCreate(
                ['product_id' => $product->id, 'version' => $version],
                [
                    'file_path'        => $stored,
                    'original_filename'=> $original,
                    'file_size'        => (int) filesize($fullPath),
                    'mime_type'        => $mimeToStore,
                    'changelog'        => $changelog ?: null,
                    'released_at'      => Carbon::now(),
                ]
            );
        }

        return new JsonResponse(['data' => [
            'file_path'       => $digital->file_path,
            'original'        => $digital->original_filename,
            'size'            => $digital->file_size,
            'download_limit'  => $digital->download_limit,
            'version'         => $digital->version,
            'processing'      => $processing,
        ]]);
    }
}
