<?php

namespace Ramon\Marketplace\Support;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\UploadedFileInterface;

/**
 * Política de segurança única para uploads de arquivo digital.
 *
 * Centraliza as listas de bloqueio (extensão + MIME) e a sequência de validação
 * compartilhada entre o caminho de admin ({@see \Ramon\Marketplace\Api\Controller\Admin\UploadDigitalFileController})
 * e o caminho do vendedor ({@see \Ramon\Marketplace\Api\Controller\UploadMyProductFileController}).
 *
 * Antes essas constantes e a lógica de validação eram copiadas nos dois
 * controllers; adicionar uma extensão perigosa exigia editar os dois e esquecer
 * um deixava um caminho de upload desprotegido. Agora há uma fonte única.
 */
class FileUploadGuard
{
    /** Teto por arquivo. Cobre theme packs com assets, bem abaixo de OOM. */
    public const MAX_BYTES = 512 * 1024 * 1024;

    /** Extensões bloqueadas de cara — qualquer coisa que o web server possa executar. */
    public const BLOCKED_EXTS = [
        'php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar', 'pht',
        'htaccess', 'htpasswd', 'cgi', 'pl', 'py',
        'jsp', 'asp', 'aspx', 'sh', 'bat', 'cmd',
    ];

    /** Padrões MIME bloqueados via `finfo`, pegando uploads `.php` renomeados. */
    public const BLOCKED_MIME_PATTERNS = [
        '/php/', '/x-httpd/', '/x-cgi/', '/x-perl/', '/x-shellscript/',
    ];

    /**
     * Valida o arquivo enviado (tamanho, extensão bloqueada, MIME server-side
     * via finfo). Mantém a mesma ordem e os mesmos shapes de erro que os dois
     * controllers usavam, preservando o contrato da API.
     *
     * @return JsonResponse resposta de erro pronta para retornar, ou
     *                      {@see ValidatedUpload} com os dados normalizados em caso de sucesso.
     */
    public function validate(?UploadedFileInterface $file): JsonResponse|ValidatedUpload
    {
        if ($file === null || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max' => self::MAX_BYTES], 413);
        }

        $original = $file->getClientFilename() ?: 'file.bin';
        $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION) ?: 'bin');
        if (! preg_match('/\A[a-z0-9]{1,10}\z/', $ext)) {
            return new JsonResponse(['error' => 'invalid_extension', 'ext' => $ext], 422);
        }
        if (in_array($ext, self::BLOCKED_EXTS, true)) {
            return new JsonResponse(['error' => 'extension_blocked', 'ext' => $ext], 422);
        }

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
        if (is_string($detectedMime)) {
            $mimeLower = strtolower($detectedMime);
            foreach (self::BLOCKED_MIME_PATTERNS as $p) {
                if (preg_match($p, $mimeLower)) {
                    return new JsonResponse(['error' => 'mime_blocked', 'detected' => $detectedMime], 422);
                }
            }
        }

        return new ValidatedUpload(
            $file,
            $original,
            $ext,
            $detectedMime ?: 'application/octet-stream',
        );
    }
}
