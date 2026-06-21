<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use RuntimeException;

/**
 * Cifra vídeos de aula EM REPOUSO com AES-256-GCM em chunks de tamanho fixo,
 * permitindo decifração por faixa (HTTP Range / seek do <video>) sem ler o
 * arquivo inteiro. O arquivo no disco vira ciphertext autenticado — acesso
 * direto ao storage (backup, FTP, outra extensão) não rende um mp4
 * reproduzível; só o streaming autorizado e assinado decifra em trânsito.
 *
 * Layout do arquivo:
 *   header(24) = magic("MPV1") | chunkSize(uint32 BE) | plainSize(uint64 BE) | salt(8)
 *   por chunk c: tag(16) | ciphertext(min(chunkSize, plainSize - c*chunkSize))
 * Nonce do chunk c = salt(8) | pack('N', c) — 12 bytes, único por chunk.
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider}.
 */
class VideoCipher
{
    public const MAGIC = 'MPV1';
    public const HEADER_LEN = 24;
    public const TAG_LEN = 16;
    public const CHUNK = 1048576;

    public function __construct(
        protected Config $config,
    ) {}

    public function available(): bool
    {
        return function_exists('openssl_encrypt')
            && in_array('aes-256-gcm', openssl_get_cipher_methods(), true);
    }

    /**
     * Lê o plaintext de $source (resource aberto) e grava o arquivo cifrado
     * em $destAbsolute. Devolve o tamanho do plaintext em bytes.
     */
    public function encryptStreamToFile($source, string $destAbsolute): int
    {
        if (! $this->available()) {
            throw new RuntimeException('VideoCipher: aes-256-gcm indisponível.');
        }
        $key = $this->key();
        $salt = random_bytes(8);

        $out = @fopen($destAbsolute, 'wb');
        if ($out === false) {
            throw new RuntimeException('VideoCipher: destino não gravável.');
        }

        fwrite($out, self::MAGIC);
        fwrite($out, pack('N', self::CHUNK));
        fwrite($out, pack('J', 0));
        fwrite($out, $salt);

        $index = 0;
        $plainSize = 0;
        while (! feof($source)) {
            $buf = '';
            while (strlen($buf) < self::CHUNK && ! feof($source)) {
                $r = fread($source, self::CHUNK - strlen($buf));
                if ($r === false || $r === '') break;
                $buf .= $r;
            }
            if ($buf === '') break;

            $nonce = $salt . pack('N', $index);
            $tag = '';
            $ct = openssl_encrypt($buf, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $nonce, $tag, '', self::TAG_LEN);
            if ($ct === false) {
                fclose($out);
                @unlink($destAbsolute);
                throw new RuntimeException('VideoCipher: falha ao cifrar chunk.');
            }
            fwrite($out, $tag);
            fwrite($out, $ct);
            $plainSize += strlen($buf);
            $index++;
        }

        fseek($out, 8, SEEK_SET);
        fwrite($out, pack('J', $plainSize));
        fclose($out);

        return $plainSize;
    }

    /**
     * Parseia o header. Devolve `[chunkSize, plainSize, salt]` ou `null`
     * quando o arquivo não é um container cifrado (legado/plaintext).
     *
     * @return array{0:int,1:int,2:string}|null
     */
    public function readHeader(string $absolute): ?array
    {
        $fh = @fopen($absolute, 'rb');
        if ($fh === false) return null;
        $header = fread($fh, self::HEADER_LEN);
        fclose($fh);

        if ($header === false || strlen($header) < self::HEADER_LEN || strncmp($header, self::MAGIC, 4) !== 0) {
            return null;
        }
        $chunkSize = (int) unpack('N', substr($header, 4, 4))[1];
        $plainSize = (int) unpack('J', substr($header, 8, 8))[1];
        $salt = substr($header, 16, 8);
        if ($chunkSize <= 0) return null;

        return [$chunkSize, $plainSize, $salt];
    }

    /**
     * Decifra a faixa de plaintext começando em $start por até $length bytes.
     * Pode devolver menos perto do fim. Devolve string vazia em falha.
     *
     * @param array{0:int,1:int,2:string} $meta
     */
    public function decryptRange(string $absolute, array $meta, int $start, int $length): string
    {
        [$chunkSize, $plainSize, $salt] = $meta;
        if ($length <= 0 || $start < 0 || $start >= $plainSize) return '';

        $key = $this->key();
        $end = min($start + $length - 1, $plainSize - 1);
        $firstChunk = intdiv($start, $chunkSize);
        $lastChunk = intdiv($end, $chunkSize);
        $storedChunk = self::TAG_LEN + $chunkSize;

        $fh = @fopen($absolute, 'rb');
        if ($fh === false) return '';

        $plain = '';
        for ($c = $firstChunk; $c <= $lastChunk; $c++) {
            $chunkPlainLen = min($chunkSize, $plainSize - $c * $chunkSize);
            if ($chunkPlainLen <= 0) break;

            fseek($fh, self::HEADER_LEN + $c * $storedChunk, SEEK_SET);
            $tag = fread($fh, self::TAG_LEN);
            $ct = fread($fh, $chunkPlainLen);
            if ($tag === false || $ct === false || strlen($tag) < self::TAG_LEN) break;

            $nonce = $salt . pack('N', $c);
            $dec = openssl_decrypt($ct, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $nonce, $tag);
            if ($dec === false) break;
            $plain .= $dec;
        }
        fclose($fh);

        return substr($plain, $start - $firstChunk * $chunkSize, $end - $start + 1);
    }

    /**
     * Chave AES de 32 bytes derivada de `marketplace_key` (config.php) por
     * HKDF, com fallback legado para `url`/`paths.base`. Mesmo segredo de
     * instância usado pelo {@see LicenseSigner}, domínio separado por info.
     */
    protected function key(): string
    {
        $secret = $this->config[LicenseSigner::CONFIG_KEY] ?? null;
        if (is_string($secret) && $secret !== '') {
            return hash_hkdf('sha256', $secret, 32, 'mp.video.key');
        }

        $url = (string) ($this->config['url'] ?? '');
        $path = (string) ($this->config['paths']['base'] ?? '');
        if ($url === '' && $path === '') {
            throw new RuntimeException('VideoCipher: defina `marketplace_key` em config.php ou garanta url/paths.base.');
        }
        return hash('sha256', 'mp.video.key|' . $url . '|' . $path, true);
    }
}
