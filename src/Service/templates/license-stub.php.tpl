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
 * Host da `url` do config.php do Flarum — o domínio canônico do fórum.
 * Sobe a partir de vendor/<vendor>/<pacote>/.marketplace até achar o config.
 */
function configUrlHost(): string
{
    static $host = null;
    if ($host !== null) return $host;

    $dir = __DIR__;
    for ($i = 0; $i < 8 && $dir !== '/' && $dir !== ''; $i++) {
        $cfg = $dir . '/config.php';
        if (is_file($cfg)) {
            $config = include $cfg;
            $url = is_array($config) ? (string) ($config['url'] ?? '') : '';
            return $host = (string) (parse_url($url, PHP_URL_HOST) ?: '');
        }
        $dir = dirname($dir);
    }
    return $host = '';
}

/**
 * Domínio do fórum onde a extensão está instalada. HTTP usa
 * HTTP_HOST/SERVER_NAME; CLI (`flarum schedule:run`, `cache:clear`) não tem
 * nenhum dos dois e cai na `url` do config.php — o MESMO domínio que o acesso
 * web envia. Antes caía direto em gethostname(): o nome da máquina ou era
 * rejeitado pelo servidor (`domain_invalid_domain`, cacheado 24h e derrubando
 * também o web, que lê o mesmo cache) ou gastava um slot de domínio à toa.
 * A porta é descartada: o servidor valida hostname, não authority.
 */
function detectDomain(): string
{
    $candidates = [
        $_SERVER['HTTP_HOST']   ?? '',
        $_SERVER['SERVER_NAME'] ?? '',
        configUrlHost(),
        function_exists('gethostname') ? (gethostname() ?: '') : '',
    ];
    foreach ($candidates as $d) {
        if (is_string($d) && $d !== '') return preg_replace('/:\d+$/', '', $d) ?? $d;
    }
    return '';
}

/**
 * Detecta versão do Flarum (se disponível). Cliente envia pra telemetria
 * — admin sabe quem está em qual versão e identifica versões piratas
 * usadas em ambientes incompatíveis.
 */
function detectFlarumVersion(): string
{
    if (defined('Flarum\\Foundation\\Application::VERSION')) {
        try { return (string) constant('Flarum\\Foundation\\Application::VERSION'); }
        catch (\Throwable) {}
    }
    return '';
}

/**
 * POST inbound assinado para /license/check.
 *
 * O servidor (CheckLicenseController) exige dois headers:
 *   X-MP-Timestamp: <unix seconds>
 *   X-MP-Signature: hex hmac-sha256(timestamp . "\n" . body, license_key)
 *
 * Sem essas duas o endpoint responde 401 — antes da assinatura inbound o
 * /license/check era um oráculo de enumeração de chaves acessível pela
 * internet. O segredo HMAC é a própria license_key (mesma que o stub já
 * recebeu no download), então não precisa de configuração extra.
 */
function callRemote(string $key): ?array
{
    if (! function_exists('curl_init') || $key === '') return null;

    $body = http_build_query([
        'key'            => $key,
        'package'        => PACKAGE_NAME,
        'domain'         => detectDomain(),
        'php_version'    => PHP_VERSION,
        'flarum_version' => detectFlarumVersion(),
    ]);

    $timestamp = time();
    $signature = hash_hmac('sha256', $timestamp . "\n" . $body, $key);

    $ch = curl_init(MARKETPLACE_URL . '/api/marketplace/license/check');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_HTTPHEADER     => [
            'Accept: application/json',
            'Content-Type: application/x-www-form-urlencoded',
            'X-MP-Timestamp: ' . $timestamp,
            'X-MP-Signature: ' . $signature,
        ],
        CURLOPT_TIMEOUT        => 6,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS      => 2,
    ]);

    $resp = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    // Sem curl_close(): é no-op desde o PHP 8.0 e virou Deprecated no 8.5 —
    // o aviso vazaria em toda requisição do comprador com display_errors.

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

/**
 * Camada 4 — anti-debug + canários.
 *
 * Detecta ambientes de análise/patching ativo e bypasses óbvios. Se
 * qualquer um casar, retorna false → isValid() vira false → extensão
 * não recebe seus extenders. Não mata o processo (evita pegar dev
 * legítimo de surpresa); só nega validação.
 */
function detectsTamperEnv(): bool
{
    // Bypass var de ambiente óbvia — atacante "tentando" pelo manual.
    if (getenv('MARKETPLACE_LICENSE_BYPASS')) return true;
    if (defined('MARKETPLACE_LICENSE_BYPASS')) return true;

    // runkit/uopz permitem redefinir funções em runtime (incl. nossas).
    if (function_exists('runkit_function_redefine')
        || function_exists('runkit7_function_redefine')
        || function_exists('uopz_set_return')
        || function_exists('uopz_redefine')) {
        return true;
    }

    // Canário: const que NUNCA deveria estar definida em prod.
    if (defined('MP_LICENSE_FORCE_VALID')) return true;

    return false;
}

/**
 * Camada 1 — unpack do payload server-side bundle.
 *
 * O servidor entrega `payload_bundle = { payload, signature, expires_at }`
 * dentro da resposta principal. Só assinatura válida + não-expirado libera
 * os dados — patchar isValid() não recupera isso.
 *
 * Os dados retornados (tier, version, secret, etc.) podem ser consumidos
 * pelo extend.php via `\\MpLicense_xxx\\payloadData('chave')`.
 */
function unpackPayloadBundle($bundle): ?array
{
    if (! is_array($bundle)) return null;
    if (! isset($bundle['payload'], $bundle['signature'], $bundle['expires_at'])) return null;

    $payload = base64_decode((string) $bundle['payload'], true);
    if (! is_string($payload)) return null;

    if (! verifySignature($payload, (string) $bundle['signature'])) return null;

    $data = json_decode($payload, true);
    if (! is_array($data)) return null;

    // Anti-replay: payload precisa estar dentro da janela de validade.
    if (isset($data['expires_at']) && (int) $data['expires_at'] < time()) return null;

    // Bind ao package + domain atual: payload roubado de outro
    // pacote/domínio não passa.
    if (isset($data['package']) && $data['package'] !== PACKAGE_NAME) return null;
    if (isset($data['domain'])) {
        $cur = strtolower(detectDomain());
        // Domínios dev passam; reais precisam casar.
        $isDev = in_array($cur, ['localhost', '127.0.0.1', '::1', ''], true)
              || preg_match('/\.(test|local|localhost)$/', $cur);
        if (! $isDev && $data['domain'] !== $cur) return null;
    }

    return $data['data'] ?? [];
}

/** Pega um valor do payload server-side em runtime. */
function payloadData(?string $key = null)
{
    static $memo = null;
    if ($memo === null) {
        $memo = $GLOBALS['__mp_payload_' . PACKAGE_NAME] ?? [];
    }
    if ($key === null) return $memo;
    return $memo[$key] ?? null;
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

    // Camada 4: ambiente comprometido = inválido por padrão.
    if (detectsTamperEnv()) return $memo = false;

    // Camada 2: canário de integridade. Se ALGUM check espalhado pelo
    // ZipPostProcessor pegou hash diferente, $GLOBALS aqui está setado.
    if (! empty($GLOBALS['__mp_integrity_violated'])) return $memo = false;

    $key = readLicenseKey();
    if ($key === '' || $key === null) return $memo = false;

    $cache = cacheFile();
    $now   = time();
    $data  = readCache($cache, $key);

    // Reidrata payload do cache pra disponibilizar via payloadData() na
    // mesma request, mesmo sem chamar remoto.
    if (is_array($data) && isset($data['payload_data']) && is_array($data['payload_data'])) {
        $GLOBALS['__mp_payload_' . PACKAGE_NAME] = $data['payload_data'];
    }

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

        // Camada 1: extrai e valida o payload server-side (se vier).
        $payloadData = null;
        if ($ok && isset($remote['payload_bundle'])) {
            $payloadData = unpackPayloadBundle($remote['payload_bundle']);
            if ($payloadData !== null) {
                $GLOBALS['__mp_payload_' . PACKAGE_NAME] = $payloadData;
            }
        }

        writeCache($cache, [
            'ts'           => $now,
            'attempt_at'   => $now,
            'ok'           => $ok,
            'key'          => $key,
            'reason'       => $remote['reason'] ?? null,
            'payload_data' => $payloadData,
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
        // e a extensão é desativada na hora. Grava via writeCache() para
        // carregar o HMAC de integridade; sem ele, readCache() rejeitaria o
        // blob e a revogação não teria efeito.
        $cache = cacheFile();
        writeCache($cache, [
            'ts'     => time(),
            'ok'     => false,
            'key'    => $key,
            'reason' => $reason,
        ], $key);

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
 * Endpoint POST /api/<short>/license/recheck — força re-checagem imediata
 * IGNORANDO o cache local. Usado pelo botão "Verificar agora" do admin
 * pra obter telemetria fresca sem esperar o TTL (24h normal / 6h SaaS).
 *
 * Mesmo HMAC do revoke. Quando recebido:
 *  1. Apaga o cache local (próxima request da extensão SEMPRE chama remoto)
 *  2. Dispara um callRemote() AGORA pra registrar telemetria atualizada
 *     no servidor sem esperar a próxima request natural do cliente
 */
class RecheckHandler implements \Psr\Http\Server\RequestHandlerInterface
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
        $reason    = (string) ($body['reason']    ?? 'recheck');
        $sig       = (string) ($body['signature'] ?? '');

        if ($package !== PACKAGE_NAME) {
            return new \Laminas\Diactoros\Response\JsonResponse(['error' => 'wrong_package'], 400);
        }
        if ($timestamp <= 0 || abs(time() - $timestamp) > 300) {
            return new \Laminas\Diactoros\Response\JsonResponse(['error' => 'stale'], 400);
        }
        $expected = hash_hmac('sha256', $package . '|' . $timestamp . '|' . $reason, $key);
        if (! hash_equals($expected, $sig)) {
            return new \Laminas\Diactoros\Response\JsonResponse(['error' => 'invalid_signature'], 403);
        }

        // 1. Apaga cache local — qualquer request futura faz callRemote.
        $cache = cacheFile();
        @unlink($cache);

        // 2. Dispara callRemote() AGORA pra registrar telemetria fresca
        //    com o IP/php/flarum atuais. Síncrono (timeout curto no curl).
        $result = callRemote($key);
        $valid  = is_array($result) && (bool) ($result['valid'] ?? false);

        return new \Laminas\Diactoros\Response\JsonResponse([
            'ok'     => true,
            'valid'  => $valid,
            'reason' => $result['reason'] ?? null,
        ]);
    }
}

function buildRecheckRoute()
{
    $short = basename(PACKAGE_NAME);
    $name  = recheckRouteName();
    return (new \Flarum\Extend\Routes('api'))
        ->post('/' . $short . '/license/recheck', $name, RecheckHandler::class);
}

function buildRecheckCsrfExempt()
{
    return (new \Flarum\Extend\Csrf())->exemptRoute(recheckRouteName());
}

function recheckRouteName(): string
{
    return 'mp.license.recheck.' . substr('{{NAMESPACE_HASH}}', 0, 8);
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
    // Sempre adiciona as rotas de canal admin (revoke + recheck) + CSRF,
    // em qualquer estado (válido, inválido, self-call). Garante que os
    // canais de push do marketplace ficam disponíveis pra revogação
    // imediata e pra "verificar agora".
    $revoke       = buildRevokeRoute();
    $revokeCsrf   = buildRevokeCsrfExempt();
    $recheck      = buildRecheckRoute();
    $recheckCsrf  = buildRecheckCsrfExempt();

    // Anti-loop robusto: casa o PATH da requisição (sem query string) contra a
    // rota de verificação. strpos() no REQUEST_URI cru era forjável — bastava
    // acrescentar `?x=/marketplace/license/check` a QUALQUER URL para cair no
    // branch de self-call e carregar a extensão SEM validar a licença. parse_url
    // descarta a query; parse_url malformado → path vazio → licença é validada
    // (fail-closed).
    $uri  = $_SERVER['REQUEST_URI'] ?? '';
    $path = is_string($uri) ? ((string) (parse_url($uri, PHP_URL_PATH) ?? '')) : '';
    if ($path !== '' && str_ends_with($path, '/marketplace/license/check')) {
        $extenders[] = $revoke;
        $extenders[] = $revokeCsrf;
        $extenders[] = $recheck;
        $extenders[] = $recheckCsrf;
        return $extenders;
    }

    if (isValid()) {
        $extenders[] = $revoke;
        $extenders[] = $revokeCsrf;
        $extenders[] = $recheck;
        $extenders[] = $recheckCsrf;
        return $extenders;
    }

    // Inválido: só os endpoints admin (pra receber reativação/recheck no futuro)
    return [$revoke, $revokeCsrf, $recheck, $recheckCsrf];
}
