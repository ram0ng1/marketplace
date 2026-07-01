<?php

namespace Ramon\Marketplace\Service;

use RuntimeException;

/**
 * Cifra vídeos de aula EM REPOUSO com AES-256-GCM em chunks de tamanho fixo,
 * permitindo decifração por faixa (HTTP Range / seek do <video>) sem ler o
 * arquivo inteiro. O arquivo no disco vira ciphertext autenticado — acesso
 * direto ao storage (backup, FTP, outra extensão) não rende um mp4
 * reproduzível; só o streaming autorizado e assinado decifra em trânsito.
 *
 * Dois layouts de arquivo coexistem; o magic no header discrimina a versão:
 *
 *   v1 ("MPV1", header 24 bytes) — legado:
 *     header = magic(4) | chunkSize(uint32 BE) | plainSize(uint64 BE) | salt(8)
 *     chave = chave-mestra global; nonce c = salt(8) | pack('N', c); sem AAD.
 *
 *   v2 ("MPV2", header 32 bytes) — formato novo:
 *     header = magic(4) | chunkSize(uint32 BE) | plainSize(uint64 BE) | fileSalt(16)
 *     Subchave por arquivo = HKDF(chave-mestra, fileSalt) — elimina o reuso da
 *     mesma chave global entre todos os vídeos. Nonce c = fileSalt[0..8) |
 *     pack('N', c). O primeiro chunk (c=0) liga o header à AAD do GCM (com o
 *     campo plainSize canonicalizado a 0, pois ele só é gravado após o stream),
 *     autenticando magic/chunkSize/fileSalt contra adulteração.
 *
 * Arquivos v1 já cifrados continuam sendo decifrados pelo caminho legado; toda
 * nova cifragem grava v2. A chave-mestra vem de `marketplace_key` (config.php)
 * via {@see EnvelopeSecret}, com candidata legada para migração transparente.
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider}.
 */
class VideoCipher
{
    public const MAGIC = 'MPV1';
    public const MAGIC_V2 = 'MPV2';
    public const HEADER_LEN = 24;
    public const HEADER_LEN_V2 = 32;
    public const TAG_LEN = 16;
    public const CHUNK = 1048576;

    /** Domínio HKDF/legado da chave-mestra desta cifra. */
    protected const KEY_INFO = 'mp.video.key';

    /** Domínio HKDF da subchave por arquivo (v2). */
    protected const FILE_KEY_INFO = 'mp.video.file';

    public function __construct(
        protected EnvelopeSecret $envelope,
    ) {}

    public function available(): bool
    {
        return function_exists('openssl_encrypt')
            && in_array('aes-256-gcm', openssl_get_cipher_methods(), true);
    }

    /**
     * Lê o plaintext de $source (resource aberto) e grava o arquivo cifrado
     * em $destAbsolute no formato v2. Devolve o tamanho do plaintext em bytes.
     */
    public function encryptStreamToFile($source, string $destAbsolute): int
    {
        if (! $this->available()) {
            throw new RuntimeException('VideoCipher: aes-256-gcm indisponível.');
        }
        $fileSalt = random_bytes(16);
        $key = hash_hkdf('sha256', $this->masterKey(), 32, self::FILE_KEY_INFO, $fileSalt);
        $nonceBase = substr($fileSalt, 0, 8);
        $aadHeader = self::MAGIC_V2 . pack('N', self::CHUNK) . pack('J', 0) . $fileSalt;

        $out = @fopen($destAbsolute, 'wb');
        if ($out === false) {
            throw new RuntimeException('VideoCipher: destino não gravável.');
        }

        fwrite($out, self::MAGIC_V2);
        fwrite($out, pack('N', self::CHUNK));
        fwrite($out, pack('J', 0));
        fwrite($out, $fileSalt);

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

            $nonce = $nonceBase . pack('N', $index);
            $aad = $index === 0 ? $aadHeader : '';
            $tag = '';
            $ct = openssl_encrypt($buf, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $nonce, $tag, $aad, self::TAG_LEN);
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
     * Parseia o header (v1 ou v2). Devolve o meta opaco consumido por
     * {@see decryptRange()} ou `null` quando o arquivo não é um container
     * cifrado (legado/plaintext).
     *
     * @return array{0:int,1:int,2:string,3:int,4:int,5:string,6:string}|null
     *         [chunkSize, plainSize, nonceBase, version, headerLen, aadHeader, fileSalt]
     */
    public function readHeader(string $absolute): ?array
    {
        $fh = @fopen($absolute, 'rb');
        if ($fh === false) return null;
        $header = fread($fh, self::HEADER_LEN_V2);
        fclose($fh);

        if ($header === false || strlen($header) < self::HEADER_LEN) {
            return null;
        }
        $magic = substr($header, 0, 4);

        if ($magic === self::MAGIC_V2) {
            if (strlen($header) < self::HEADER_LEN_V2) return null;
            $chunkSize = (int) unpack('N', substr($header, 4, 4))[1];
            $plainSize = (int) unpack('J', substr($header, 8, 8))[1];
            $fileSalt  = substr($header, 16, 16);
            if ($chunkSize <= 0) return null;
            $nonceBase = substr($fileSalt, 0, 8);
            // AAD canônica: header com o campo plainSize (offset 8, 8 bytes)
            // zerado — o plainSize real é gravado só ao fim do stream, então
            // não pode entrar na AAD do chunk 0 cifrado antes dele.
            $aadHeader = substr($header, 0, 8) . pack('J', 0) . $fileSalt;
            return [$chunkSize, $plainSize, $nonceBase, 2, self::HEADER_LEN_V2, $aadHeader, $fileSalt];
        }

        if ($magic === self::MAGIC) {
            $chunkSize = (int) unpack('N', substr($header, 4, 4))[1];
            $plainSize = (int) unpack('J', substr($header, 8, 8))[1];
            $salt = substr($header, 16, 8);
            if ($chunkSize <= 0) return null;
            return [$chunkSize, $plainSize, $salt, 1, self::HEADER_LEN, '', ''];
        }

        return null;
    }

    /**
     * Decifra a faixa de plaintext começando em $start por até $length bytes.
     * Pode devolver menos perto do fim. Devolve string vazia em falha.
     *
     * @param array{0:int,1:int,2:string,3:int,4:int,5:string,6:string} $meta
     */
    public function decryptRange(string $absolute, array $meta, int $start, int $length): string
    {
        [$chunkSize, $plainSize, $nonceBase, $version, $headerLen, $aadHeader, $fileSalt] = $meta;
        if ($length <= 0 || $start < 0 || $start >= $plainSize) return '';

        $candidates = $this->chunkKeyCandidates((int) $version, (string) $fileSalt);
        $end = min($start + $length - 1, $plainSize - 1);
        $firstChunk = intdiv($start, $chunkSize);
        $lastChunk = intdiv($end, $chunkSize);
        $storedChunk = self::TAG_LEN + $chunkSize;

        $fh = @fopen($absolute, 'rb');
        if ($fh === false) return '';

        $chosen = null;
        $plain = '';
        for ($c = $firstChunk; $c <= $lastChunk; $c++) {
            $chunkPlainLen = min($chunkSize, $plainSize - $c * $chunkSize);
            if ($chunkPlainLen <= 0) break;

            fseek($fh, $headerLen + $c * $storedChunk, SEEK_SET);
            $tag = fread($fh, self::TAG_LEN);
            $ct = fread($fh, $chunkPlainLen);
            if ($tag === false || $ct === false || strlen($tag) < self::TAG_LEN) break;

            $nonce = $nonceBase . pack('N', $c);
            $aad = ($version >= 2 && $c === 0) ? $aadHeader : '';

            $dec = false;
            if ($chosen !== null) {
                $dec = openssl_decrypt($ct, 'aes-256-gcm', $chosen, OPENSSL_RAW_DATA, $nonce, $tag, $aad);
            } else {
                foreach ($candidates as $key) {
                    $try = openssl_decrypt($ct, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $nonce, $tag, $aad);
                    if ($try !== false) {
                        $dec = $try;
                        $chosen = $key;
                        break;
                    }
                }
            }
            if ($dec === false) break;
            $plain .= $dec;
        }
        fclose($fh);

        return substr($plain, $start - $firstChunk * $chunkSize, $end - $start + 1);
    }

    /**
     * Chave-mestra AES de 32 bytes derivada de `marketplace_key` por
     * {@see EnvelopeSecret::deriveKey()} (HKDF forte ou legado com aviso).
     */
    protected function masterKey(): string
    {
        return $this->envelope->deriveKey(self::KEY_INFO);
    }

    /**
     * Candidatas de chave-mestra para decifração: a chave atual primeiro,
     * depois a derivação legada fraca — para migrar vídeos cifrados antes do
     * provisionamento de `marketplace_key`.
     *
     * @return list<string>
     */
    protected function masterKeyCandidates(): array
    {
        $keys   = [$this->masterKey()];
        $legacy = $this->envelope->legacyKey(self::KEY_INFO);
        if (! in_array($legacy, $keys, true)) {
            $keys[] = $legacy;
        }
        return $keys;
    }

    /**
     * Candidatas de chave por chunk. Em v1 são as próprias chaves-mestras;
     * em v2, a subchave por arquivo HKDF(chave-mestra, fileSalt) de cada
     * candidata.
     *
     * @return list<string>
     */
    protected function chunkKeyCandidates(int $version, string $fileSalt): array
    {
        $masters = $this->masterKeyCandidates();
        if ($version < 2) {
            return $masters;
        }
        return array_map(
            fn (string $master): string => hash_hkdf('sha256', $master, 32, self::FILE_KEY_INFO, $fileSalt),
            $masters
        );
    }
}
