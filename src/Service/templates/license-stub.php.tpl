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
// 1 dia normal, 6 horas SaaS. O cliente bate no /license/check no MÁXIMO
// uma vez por dia em uso normal — revogações imediatas chegam via push
// (RevokeHandler), não via polling.
const CACHE_TTL       = (IS_SAAS === '1') ? 21600 : 86400;
// Anti-stampede: depois de uma tentativa de callRemote() (sucedida OU
// falha), aguarda no MÍNIMO N segundos antes de tentar de novo, mesmo
// que o cache esteja expirado. Mata loops onde várias requests do
// Flarum disparam validação simultânea.
const REMOTE_BACKOFF  = 300; // 5 minutos
// Chave pública Ed25519 (sodium) do servidor marketplace, base64.
// Usada pra verificar a assinatura das respostas — fake server NÃO consegue
// gerar resposta `valid:true` aceita aqui mesmo se controlar o DNS/proxy.
const SIGNATURE_PUBLIC_KEY = '{{SIGNATURE_PUBLIC_KEY}}';
// Salt fixo embutido pro HMAC do cache local — diferente por pacote.
const CACHE_HMAC_SALT = '{{CACHE_HMAC_SALT}}';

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

/**
 * Domínio do servidor onde a extensão está instalada. Cobre HTTP via
 * HTTP_HOST/SERVER_NAME e CLI via gethostname() — `composer require`
 * em CLI não tem HTTP_HOST, mas precisamos identificar a máquina.
 */
function detectDomain(): string
{
    $candidates = [
        $_SERVER['HTTP_HOST']   ?? '',
        $_SERVER['SERVER_NAME'] ?? '',
        function_exists('gethostname') ? (gethostname() ?: '') : '',
    ];
    foreach ($candidates as $d) {
        if (is_string($d) && $d !== '') return $d;
    }
    return '';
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
            'domain'  => detectDomain(),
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
    $envelope = json_decode($resp, true);
    if (! is_array($envelope) || ! isset($envelope['payload'], $envelope['signature'])) {
        // Resposta sem envelope assinado = servidor falso ou versão antiga.
        // Rejeita por segurança — fail-closed evita aceitar qualquer
        // coisa que não venha do servidor real.
        return null;
    }

    // Verifica assinatura Ed25519 com chave pública embutida no stub.
    // Atacante que controle DNS/proxy não consegue forjar uma assinatura
    // válida porque não tem a chave privada do marketplace.
    if (! verifySignature((string) $envelope['payload'], (string) $envelope['signature'])) {
        return null;
    }

    $data = json_decode((string) $envelope['payload'], true);
    return is_array($data) ? $data : null;
}

/**
 * Verifica assinatura Ed25519 do payload usando a chave pública embutida.
 * Sem libsodium ou chave inválida → rejeita (fail-closed).
 */
function verifySignature(string $payload, string $signatureB64): bool
{
    if (! function_exists('sodium_crypto_sign_verify_detached')) return false;
    if (SIGNATURE_PUBLIC_KEY === '' || strpos(SIGNATURE_PUBLIC_KEY, '{{') === 0) return false;
    $pub = base64_decode(SIGNATURE_PUBLIC_KEY, true);
    $sig = base64_decode($signatureB64, true);
    if (! is_string($pub) || strlen($pub) !== SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES) return false;
    if (! is_string($sig) || strlen($sig) !== SODIUM_CRYPTO_SIGN_BYTES) return false;
    try {
        return sodium_crypto_sign_verify_detached($sig, $payload, $pub);
    } catch (\Throwable) {
        return false;
    }
}

/**
 * HMAC do conteúdo de cache usando (license_key + salt fixo embutido).
 * Sem isso, atacante com acesso ao /tmp pode editar o JSON pra setar
 * `ok: true` e enganar a validação até o TTL expirar.
 */
function cacheHmac(string $json, string $key): string
{
    return hash_hmac('sha256', $json, $key . '|' . CACHE_HMAC_SALT);
}

function readCache(string $cacheFile, string $key): ?array
{
    if (! is_file($cacheFile)) return null;
    $raw = (string) @file_get_contents($cacheFile);
    // Formato: "<json>\n<hmac>"
    $nl = strrpos($raw, "\n");
    if ($nl === false) return null;
    $json = substr($raw, 0, $nl);
    $sig  = trim(substr($raw, $nl + 1));
    $expected = cacheHmac($json, $key);
    // hash_equals — comparação constant-time pra não vazar info via timing.
    if (! hash_equals($expected, $sig)) return null;
    $data = json_decode($json, true);
    return is_array($data) ? $data : null;
}

function writeCache(string $cacheFile, array $data, string $key): void
{
    $json = json_encode($data, JSON_UNESCAPED_SLASHES);
    if (! is_string($json)) return;
    $hmac = cacheHmac($json, $key);
    @file_put_contents($cacheFile, $json . "\n" . $hmac);
}

function isValid(): bool
{
    static $memo = null; // Memo da resposta na MESMA request (evita reler cache)
    if ($memo !== null) return $memo;

    $key = readLicenseKey();
    if ($key === '' || $key === null) return $memo = false;

    $cache = cacheFile();
    $now   = time();
    $data  = readCache($cache, $key);

    // 1) Cache fresco dentro do TTL → retorna sem nem pensar em chamar remoto.
    if (is_array($data) && isset($data['ts'], $data['ok'])
        && ($now - (int) $data['ts']) < CACHE_TTL
        && ($data['key'] ?? null) === $key) {
        return $memo = (bool) $data['ok'];
    }

    // 2) Anti-stampede: a última TENTATIVA (sucesso ou falha) foi recente?
    //    Se foi, NÃO chama remoto — retorna o último `ok` cacheado, mesmo
    //    que o TTL tenha expirado. Mata loops infinitos: várias requests
    //    paralelas do Flarum não disparam N HTTPs simultâneos pro server.
    if (is_array($data) && isset($data['attempt_at'])
        && ($now - (int) $data['attempt_at']) < REMOTE_BACKOFF) {
        return $memo = (bool) ($data['ok'] ?? false);
    }

    // 3) TTL expirou e backoff também — tenta remoto.
    $remote = callRemote($key);
    if (is_array($remote) && isset($remote['valid'])) {
        $ok = (bool) $remote['valid'];
        writeCache($cache, [
            'ts'         => $now,
            'attempt_at' => $now,
            'ok'         => $ok,
            'key'        => $key,
            'reason'     => $remote['reason'] ?? null,
        ], $key);
        return $memo = $ok;
    }

    // 4) Remote falhou. Persiste o `attempt_at` pra que próximas requests
    //    desta janela (5min) não tentem de novo — fail-closed mas SEM
    //    martelar o servidor. Mantém o último `ok` válido se existir.
    $lastOk = is_array($data) && isset($data['ok']) ? (bool) $data['ok'] : false;
    $lastTs = is_array($data) && isset($data['ts']) ? (int) $data['ts'] : 0;
    writeCache($cache, [
        'ts'         => $lastTs,
        'attempt_at' => $now,
        'ok'         => $lastOk,
        'key'        => $key,
        'reason'     => 'remote_unreachable',
    ], $key);

    // Fail-closed após CACHE_TTL*2 sem confirmação remota.
    if ($lastTs > 0 && ($now - $lastTs) < (CACHE_TTL * 2)) {
        return $memo = $lastOk;
    }
    return $memo = false;
}

/**
 * Endpoint POST /api/<short>/license/revoke chamado pelo marketplace
 * quando o admin revoga ou a sub expira. Valida HMAC com a chave local
 * e marca o cache como inválido — efeito imediato, sem esperar TTL.
 *
 * Sem essa rota o push do LicenseNotifier sempre dava 404 e o cliente
 * só perdia acesso quando o cache expirava (até 6h depois).
 */
class RevokeHandler implements \Psr\Http\Server\RequestHandlerInterface
{
    public function handle(\Psr\Http\Message\ServerRequestInterface $request): \Psr\Http\Message\ResponseInterface
    {
        $raw  = (string) $request->getBody();
        $body = json_decode($raw, true);
        if (! is_array($body)) {
            return new \Laminas\Diactoros\Response\JsonResponse(['error' => 'bad_payload'], 400);
        }

        $key = readLicenseKey();
        if (! $key) {
            return new \Laminas\Diactoros\Response\JsonResponse(['error' => 'no_key'], 400);
        }

        $package   = (string) ($body['package']   ?? '');
        $timestamp = (int)    ($body['timestamp'] ?? 0);
        $reason    = (string) ($body['reason']    ?? 'revoked');
        $sig       = (string) ($body['signature'] ?? '');

        if ($package !== PACKAGE_NAME) {
            return new \Laminas\Diactoros\Response\JsonResponse(['error' => 'wrong_package'], 400);
        }

        // Anti-replay: timestamp dentro de ±5 minutos
        if ($timestamp <= 0 || abs(time() - $timestamp) > 300) {
            return new \Laminas\Diactoros\Response\JsonResponse(['error' => 'stale'], 400);
        }

        // Valida HMAC — só quem tem a license_key consegue assinar
        $expected = hash_hmac('sha256', $package . '|' . $timestamp . '|' . $reason, $key);
        if (! hash_equals($expected, $sig)) {
            return new \Laminas\Diactoros\Response\JsonResponse(['error' => 'invalid_signature'], 403);
        }

        // Marca cache como inválido — próxima chamada gate() vê ok=false
        // e a extensão é desativada na hora.
        $cache = cacheFile();
        @file_put_contents($cache, json_encode([
            'ts'     => time(),
            'ok'     => false,
            'key'    => $key,
            'reason' => $reason,
        ]));

        return new \Laminas\Diactoros\Response\JsonResponse(['ok' => true, 'reason' => $reason]);
    }
}

/**
 * Constrói o Extend\Routes que registra o endpoint de revoke.
 * Path inclui o nome curto do pacote pra evitar colisão entre extensões
 * com licença injetada no mesmo Flarum.
 */
function buildRevokeRoute()
{
    $short = basename(PACKAGE_NAME);
    $name  = revokeRouteName();
    return (new \Flarum\Extend\Routes('api'))
        ->post('/' . $short . '/license/revoke', $name, RevokeHandler::class);
}

/**
 * Isenta a rota de revoke do CSRF — push é server-to-server (LicenseNotifier
 * do marketplace), não vem de browser, então CSRF token nunca está presente.
 * Segurança garantida pelo HMAC-SHA256 com a license_key local no handler.
 */
function buildRevokeCsrfExempt()
{
    return (new \Flarum\Extend\Csrf())->exemptRoute(revokeRouteName());
}

function revokeRouteName(): string
{
    return 'mp.license.revoke.' . substr('{{NAMESPACE_HASH}}', 0, 8);
}

/**
 * Hook chamado pelo extend.php do pacote. Se inválido, retorna array
 * com APENAS a rota de revoke (mantém o canal de comunicação aberto pra
 * reativação) — sem os extenders do plugin, ele fica "morto".
 *
 * Anti-loop: se o servidor atual ESTÁ servindo a rota /license/check
 * (marketplace e cliente no MESMO Flarum), pula a validação. Sem isso,
 * cada request à rota faz um boot que carrega esta extensão, que valida,
 * que dispara outra request à mesma rota — loop infinito até timeout.
 * No mundo real (cliente em outro Flarum) essa string nunca casa.
 */
function gate(array $extenders): array
{
    // Sempre adiciona a rota de revoke + isenção de CSRF, em qualquer
    // estado (válido, inválido, self-call). Garante que o canal de
    // push do marketplace fica disponível.
    $revoke      = buildRevokeRoute();
    $revokeCsrf  = buildRevokeCsrfExempt();

    $uri = $_SERVER['REQUEST_URI'] ?? '';
    if (is_string($uri) && strpos($uri, '/marketplace/license/check') !== false) {
        $extenders[] = $revoke;
        $extenders[] = $revokeCsrf;
        return $extenders;
    }

    if (isValid()) {
        $extenders[] = $revoke;
        $extenders[] = $revokeCsrf;
        return $extenders;
    }

    // Inválido: só o endpoint de revoke (pra receber re-ativação no futuro)
    return [$revoke, $revokeCsrf];
}
