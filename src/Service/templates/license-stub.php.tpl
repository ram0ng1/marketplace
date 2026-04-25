<?php
/**
 * Marketplace License Validator — INJETADO AUTOMATICAMENTE
 * NÃO EDITE — modificações tornam o pacote inválido. Para trocar a
 * chave, reinstale o pacote via `composer require`.
 *
 * Geração: {{GENERATED_AT}}
 * Pacote: {{PACKAGE_NAME}}
 */

namespace MpLicense_{{NAMESPACE_HASH}};

if (defined(__NAMESPACE__ . '\\LICENSE_LOADED')) {
    return;
}
define(__NAMESPACE__ . '\\LICENSE_LOADED', true);

// Constantes injetadas pelo marketplace ao processar o ZIP.
// LICENSE_KEY é injetada PER-DOWNLOAD pelo ComposerDownloadController
// — cada cliente recebe o ZIP com SUA chave embutida. Se vier vazia
// (caso raro de download legado), caímos no fallback readLicenseKey().
const MARKETPLACE_URL = '{{MARKETPLACE_URL}}';
const PACKAGE_NAME    = '{{PACKAGE_NAME}}';
const LICENSE_KEY     = '{{LICENSE_KEY}}';
// IS_SAAS = '1' → produto é SaaS, TTL menor pra revogações se propagarem rápido.
const IS_SAAS         = '{{IS_SAAS}}';
const CACHE_TTL       = (IS_SAAS === '1') ? 3600 : 21600; // 1h SaaS, 6h normal

/**
 * Resolve a chave de licença. Prioridade:
 *  1. Const LICENSE_KEY (injetada no download).
 *  2. config.php do Flarum: $config['marketplace_license'] = '...'
 *  3. variável de ambiente: MARKETPLACE_LICENSE
 *  4. arquivo: <flarum>/storage/marketplace-license.txt
 */
function readLicenseKey(): ?string
{
    static $cached = null;
    if ($cached !== null) return $cached ?: null;

    if (LICENSE_KEY !== '' && strpos(LICENSE_KEY, '{{') !== 0) {
        return $cached = LICENSE_KEY;
    }

    $dir = __DIR__;
    for ($i = 0; $i < 8 && $dir !== '/' && $dir !== ''; $i++) {
        $cfg = $dir . '/config.php';
        if (is_file($cfg)) {
            $config = include $cfg;
            if (is_array($config) && ! empty($config['marketplace_license'])) {
                return $cached = (string) $config['marketplace_license'];
            }
            $storageFile = $dir . '/storage/marketplace-license.txt';
            if (is_file($storageFile)) {
                $key = trim((string) @file_get_contents($storageFile));
                if ($key !== '') return $cached = $key;
            }
            break;
        }
        $dir = dirname($dir);
    }

    $env = getenv('MARKETPLACE_LICENSE');
    if ($env) return $cached = (string) $env;

    return $cached = '';
}

function cacheFile(): string
{
    $dir = sys_get_temp_dir() . '/marketplace-license';
    if (! is_dir($dir)) @mkdir($dir, 0775, true);
    $hash = substr(hash('sha256', PACKAGE_NAME . MARKETPLACE_URL), 0, 16);
    return $dir . '/' . $hash . '.json';
}

function callRemote(string $key): ?array
{
    if (! function_exists('curl_init') || $key === '') return null;

    $ch = curl_init(MARKETPLACE_URL . '/api/marketplace/license/check');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query([
            'key'     => $key,
            'package' => PACKAGE_NAME,
            'domain'  => $_SERVER['HTTP_HOST'] ?? '',
        ]),
        CURLOPT_HTTPHEADER     => ['Accept: application/json'],
        CURLOPT_TIMEOUT        => 6,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS      => 2,
    ]);

    $resp = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($code !== 200 || ! is_string($resp)) return null;
    $data = json_decode($resp, true);
    return is_array($data) ? $data : null;
}

function isValid(): bool
{
    $key = readLicenseKey();
    if ($key === '' || $key === null) return false;

    $cache = cacheFile();
    $now   = time();

    if (is_file($cache)) {
        $data = @json_decode((string) @file_get_contents($cache), true);
        if (is_array($data) && isset($data['ts'], $data['ok'])
            && ($now - (int) $data['ts']) < CACHE_TTL
            && ($data['key'] ?? null) === $key) {
            return (bool) $data['ok'];
        }
    }

    $remote = callRemote($key);
    if (is_array($remote) && isset($remote['valid'])) {
        $ok = (bool) $remote['valid'];
        @file_put_contents($cache, json_encode([
            'ts' => $now, 'ok' => $ok, 'key' => $key,
            'reason' => $remote['reason'] ?? null,
        ]));
        return $ok;
    }

    // Sem rede E sem cache válido — fail-closed após CACHE_TTL*2 (12h).
    if (is_file($cache)) {
        $data = @json_decode((string) @file_get_contents($cache), true);
        if (is_array($data) && isset($data['ts'], $data['ok'])
            && ($now - (int) $data['ts']) < (CACHE_TTL * 2)) {
            return (bool) $data['ok'];
        }
    }
    return false;
}

/**
 * Hook chamado pelo extend.php do pacote. Se inválido, retorna array
 * vazio — Flarum carrega o pacote sem registrar nada (o pacote fica
 * "ativo" mas sem efeito).
 *
 * Anti-loop: se o servidor atual ESTÁ servindo a rota /license/check
 * (marketplace e cliente no MESMO Flarum), pula a validação. Sem isso,
 * cada request à rota faz um boot que carrega esta extensão, que valida,
 * que dispara outra request à mesma rota — loop infinito até timeout.
 * No mundo real (cliente em outro Flarum) essa string nunca casa.
 */
function gate(array $extenders): array
{
    $uri = $_SERVER['REQUEST_URI'] ?? '';
    if (is_string($uri) && strpos($uri, '/marketplace/license/check') !== false) {
        return $extenders;
    }
    return isValid() ? $extenders : [];
}
