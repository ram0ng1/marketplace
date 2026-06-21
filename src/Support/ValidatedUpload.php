<?php

namespace Ramon\Marketplace\Support;

use Psr\Http\Message\UploadedFileInterface;

/**
 * Resultado de uma validação bem-sucedida em {@see FileUploadGuard::validate()}.
 *
 * Carrega o arquivo já validado (não-nulo) e seus dados normalizados, evitando
 * que os controllers de upload recomputem nome/extensão/MIME ou voltem a tratar
 * o arquivo como possivelmente nulo após a validação.
 */
final readonly class ValidatedUpload
{
    public function __construct(
        public UploadedFileInterface $file,
        public string $originalFilename,
        public string $ext,
        public string $mimeType,
    ) {}
}
