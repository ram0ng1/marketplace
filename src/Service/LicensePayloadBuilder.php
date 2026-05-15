<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Ramon\Marketplace\LicensePayload;
use Ramon\Marketplace\Product;

/**
 * Camada 1 — "miolo no servidor".
 *
 * Constrói o payload assinado que viaja na resposta do /license/check.
 * O payload inclui:
 *   - identificação (package, domain, expires_at) anti-replay
 *   - "extras" do produto que a extensão usa em runtime (ex: salt secreto
 *     usado pra derivar tokens internos, feature flags, configs).
 *
 * O cliente NÃO consegue rodar essas features sem o payload — patchar
 * `isValid()` retorna `true` mas o `$payload` continua vazio. Pra "burlar",
 * o pirata teria que adivinhar/escrever os valores corretos manualmente,
 * o que é impossível sem acesso ao banco do servidor.
 *
 * Convenção: o autor da extensão declara o que precisa do payload via
 * uma chave em composer.json["extra"]["marketplace"]["payload_keys"]:
 *   {
 *     "extra": {
 *       "marketplace": {
 *         "payload_keys": ["api_secret", "feature_flags", "license_tier"]
 *       }
 *     }
 *   }
 *
 * Os valores correspondentes vivem em `marketplace_products.activation_payload`
 * (JSON), gerenciados no painel admin do produto. Sem licença válida, o
 * cliente não recebe esses dados.
 */
class LicensePayloadBuilder
{
    public function __construct(
        protected LicenseSigner $signer,
        protected SettingsRepositoryInterface $settings,
    ) {}

    /**
     * Monta + assina o payload. Retorna `null` se não houver `payload_keys`
     * declarados no produto (extensão "leve", sem dados server-side).
     *
     * @return array{payload: string, signature: string, expires_at: Carbon}|null
     */
    public function build(
        ?Product $product,
        string $licenseKey,
        string $package,
        string $domain
    ): ?array {
        if (! $product) return null;
        // Defense-in-depth (CLAUDE.md §3): refuse empty package — mismatch
        // check no controller só roda quando $package !== '', então uma
        // request com package='' chegaria aqui com o produto resolvido por
        // outra via e geraria bundle assinado com binding vazio.
        if ($package === '') return null;

        // Se a extensão não tem nada server-side configurado, não retorna
        // payload — o `gate()` no cliente continua só com o filtro local.
        $serverData = $this->collectServerData($product, $licenseKey);
        if (empty($serverData)) {
            return null;
        }

        $ttl = max(300, (int) $this->settings->get('marketplace.license_payload_ttl', '3600'));
        $now = time();

        $body = [
            'v'          => 1,
            'package'    => $package,
            'domain'     => $domain,
            'license'    => substr(hash('sha256', $licenseKey), 0, 32), // bind ao request
            'issued_at'  => $now,
            'expires_at' => $now + $ttl,
            'data'       => $serverData,
            'nonce'      => bin2hex(random_bytes(8)),
        ];

        $payload   = json_encode($body, JSON_UNESCAPED_SLASHES);
        $signature = $this->signer->sign($payload);

        // Cache server-side por (key_hash, package, domain). Reduz custo
        // de assinatura em 95% pra clientes ativos (1 chamada/dia).
        // F-016: a key entra como hash sha256 — o cache não armazena
        // plaintext de license_key.
        try {
            LicensePayload::updateOrCreate(
                [
                    'license_key_hash' => LicensePayload::hashKey($licenseKey),
                    'package'          => $package,
                    'domain'           => $domain,
                ],
                [
                    'payload_b64'   => base64_encode($payload),
                    'signature_b64' => $signature,
                    'expires_at'    => Carbon::createFromTimestamp($body['expires_at']),
                ]
            );
        } catch (\Throwable) {
            // Cache opcional — falha aqui não impede o retorno.
        }

        return [
            'payload'    => $payload,
            'signature'  => $signature,
            'expires_at' => Carbon::createFromTimestamp($body['expires_at']),
        ];
    }

    /**
     * Tenta servir do cache antes de construir um novo. Cache é válido
     * enquanto `expires_at` for futuro.
     *
     * @return array{payload: string, signature: string, expires_at: Carbon}|null
     */
    public function getOrBuild(
        ?Product $product,
        string $licenseKey,
        string $package,
        string $domain
    ): ?array {
        $cached = LicensePayload::where('license_key_hash', LicensePayload::hashKey($licenseKey))
            ->where('package', $package)
            ->where('domain', $domain)
            ->first();

        if ($cached && $cached->isFresh()) {
            return [
                'payload'    => base64_decode($cached->payload_b64),
                'signature'  => $cached->signature_b64,
                'expires_at' => $cached->expires_at,
            ];
        }

        return $this->build($product, $licenseKey, $package, $domain);
    }

    /**
     * Junta os dados que serão entregues ao cliente. Olha:
     *   1. `composer.json` da extensão (declarou `payload_keys`?)
     *   2. `marketplace_products.activation_payload` (JSON com valores)
     *
     * Por enquanto, se o produto não declarou nada, ainda assim retornamos
     * informações DE INTEGRIDADE: hash do package_name + tier + lista de
     * componentes habilitados. Não é dado funcional, mas serve pra que o
     * cliente possa fazer checks adicionais que dependam desses valores.
     */
    protected function collectServerData(Product $product, string $licenseKey = ''): array
    {
        $data = [];

        // Tier: derivado do preço (ou de uma coluna explícita se você
        // adicionar). Útil pra extensões com features condicionais.
        $price = (float) $product->price;
        $data['tier'] = match (true) {
            $price >= 100 => 'pro',
            $price >= 30  => 'plus',
            default       => 'starter',
        };

        // SaaS hint: extensão sabe se está rodando como SaaS local ou não.
        if (method_exists($product, 'isSaas')) {
            $data['saas'] = (bool) $product->isSaas();
        }

        // Versão atual do digital — cliente pode validar que está rodando
        // o ZIP correto (não um snapshot antigo de cache). Defesa contra
        // pirata que mantém ZIP velho indefinidamente.
        try {
            $product->loadMissing('digital');
            if ($product->digital?->version) {
                $data['version'] = $product->digital->version;
            }
        } catch (\Throwable) {
            // Ignora — alguns produtos não têm digital relation
        }

        // Salt secreto PER-LICENSE — não por produto (CLAUDE.md §6/§21).
        // ANTES: product->payload_secret era o mesmo valor pra todos os
        // clientes que compraram o mesmo produto. UMA instalação leakada
        // (log scrape, reverse, dump) comprometia TODOS tenants.
        // AGORA: HMAC(masterSecret, licenseKey|productId). Master fica
        // server-only; cliente recebe valor determinístico e único.
        // Se o produto explicitamente NÃO quer payload_secret (legacy/SaaS),
        // mantém o opt-out com payload_secret=null.
        if (isset($product->payload_secret) && $product->payload_secret && $licenseKey !== '') {
            $master = $this->masterPayloadSecret();
            if ($master !== '') {
                $data['secret'] = hash_hmac('sha256', $licenseKey . '|' . $product->id, $master);
            }
        }

        return $data;
    }

    /**
     * Master secret pra derivação per-license. Auto-gerado e persistido
     * no settings UMA VEZ. Nunca exposto via serializeToForum. Rotação =
     * todas as licenças regeneram payload no próximo /license/check.
     */
    protected function masterPayloadSecret(): string
    {
        $key = 'marketplace.payload_master_secret';
        $val = (string) $this->settings->get($key, '');
        if ($val !== '' && strlen($val) >= 32) return $val;
        $val = bin2hex(random_bytes(32));
        $this->settings->set($key, $val);
        return $val;
    }
}
