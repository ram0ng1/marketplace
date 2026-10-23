<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Support\PackageName;
use Ramon\Marketplace\Service\Book\BookLinker;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\TagSyncer;

class CreateProductController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
        protected BookLinker $bookLinker,
        protected TagSyncer $tagSyncer,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $body = (array) $request->getParsedBody();

        $name = trim((string) ($body['name'] ?? ''));
        if ($name === '') {
            return new JsonResponse(['error' => 'name_required'], 422);
        }
        $slug = Str::slug($body['slug'] ?? $name);
        if (Product::where('slug', $slug)->exists()) {
            $slug .= '-' . substr(bin2hex(random_bytes(2)), 0, 4);
        }

        $type          = (string) ($body['type'] ?? 'physical');
        $visibility    = (string) ($body['visibility'] ?? 'public');
        $billingCycle  = (string) ($body['billing_cycle'] ?? 'one_time');

        // Plano (tier): concede grupo(s) do Flarum E/OU dispara webhook externo.
        $grantsGroupId = self::sanitizeGroupId($body['grants_group_id'] ?? null);
        $planGroupIds  = self::sanitizeGroupIds($body['plan_group_ids'] ?? null);
        $planWebhook   = self::sanitizeWebhookUrl($body['plan_webhook_url'] ?? null);
        $planSecret    = self::sanitizeWebhookSecret($body['plan_webhook_secret'] ?? null);
        $planEvents    = self::sanitizeWebhookEvents($body['plan_webhook_events'] ?? null);

        // O nome do pacote volta para a loja DENTRO de um `composer require`
        // que o comprador copia para o terminal — formato inválido aqui vira
        // comando extra colado lá (ClickFix). Rejeita em vez de gravar.
        $packageName = null;
        if (! empty($body['package_name'])) {
            $packageName = PackageName::normalize($body['package_name']);
            if ($packageName === null) {
                return new JsonResponse(['error' => 'invalid_package_name'], 422);
            }
        }

        $categoryId = (int) ($body['category_id'] ?? 0);
        if ($categoryId <= 0 || ! Category::query()->whereKey($categoryId)->exists()) {
            $categoryId = (int) (Category::query()->min('id') ?? 0);
        }
        if ($categoryId <= 0) {
            return new JsonResponse(['error' => 'category_required'], 422);
        }

        // Livro: produto digital ligado a um Book. Valida o SHAPE antes (§64).
        $bookId = null;
        if ($type === 'digital' && isset($body['book']) && is_array($body['book']) && $body['book'] !== []) {
            $bookId = $this->bookLinker->sync(null, $name, $body['book']);
        }

        $product = Product::create([
            'category_id'   => $categoryId,
            'name'          => $name,
            'slug'          => $slug,
            'price'         => (float) ($body['price'] ?? 0),
            'price_yearly'  => isset($body['price_yearly']) && $body['price_yearly'] !== '' && $body['price_yearly'] !== null
                ? (float) $body['price_yearly']
                : null,
            'extended_price' => isset($body['extended_price']) && $body['extended_price'] !== ''
                ? max(0.0, (float) $body['extended_price'])
                : null,
            'sale_price'    => isset($body['sale_price']) && $body['sale_price'] !== ''
                ? max(0.0, (float) $body['sale_price'])
                : null,
            'sale_active'    => filter_var($body['sale_active'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'sale_starts_at' => Product::parseSaleDate($body['sale_starts_at'] ?? null),
            'sale_ends_at'   => Product::parseSaleDate($body['sale_ends_at'] ?? null),
            'shipping_cost' => (float) ($body['shipping_cost'] ?? 0),
            'stock'         => (int) ($body['stock'] ?? 0),
            'type'          => in_array($type, ['physical', 'digital', 'service', 'course'], true) ? $type : 'physical',
            'description'   => $body['description'] ?? null,
            'features'      => $body['features'] ?? null,
            'active'         => (bool) ($body['active'] ?? true),
            'visibility'     => in_array($visibility, ['public', 'private', 'unlisted'], true) ? $visibility : 'public',
            'is_open_source'  => (bool) ($body['is_open_source'] ?? false),
            'featured'        => (bool) ($body['featured'] ?? false),
            'order_bump'      => (bool) ($body['order_bump'] ?? false),
            'is_saas'         => (bool) ($body['is_saas'] ?? false),
            'unique_per_buyer'=> (bool) ($body['unique_per_buyer'] ?? false),
            'manual_activation' => filter_var($body['manual_activation'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'package_name'    => $packageName,
            'package_encrypt' => array_key_exists('package_encrypt', $body)
                ? filter_var($body['package_encrypt'], FILTER_VALIDATE_BOOLEAN)
                : true,
            'course_id'       => !empty($body['course_id']) ? (int) $body['course_id'] : null,
            'discussion_id'   => (isset($body['discussion_id']) && (int) $body['discussion_id'] > 0
                && \Flarum\Discussion\Discussion::query()->whereKey((int) $body['discussion_id'])->exists())
                ? (int) $body['discussion_id'] : null,
            'book_id'         => $bookId,
            'github_repo'     => !empty($body['github_repo']) ? trim((string) $body['github_repo']) : null,
            'billing_cycle'   => in_array($billingCycle, ['one_time', 'monthly', 'yearly'], true) ? $billingCycle : 'one_time',
            'grants_group_id' => $grantsGroupId,
            'plan_group_ids'  => $planGroupIds,
            'plan_webhook_url'=> $planWebhook,
            'plan_webhook_secret' => $planSecret,
            'plan_webhook_events' => $planEvents,
            'plan_premium_bump' => filter_var($body['plan_premium_bump'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'plan_notify'     => filter_var($body['plan_notify'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'plan_notify_admin'  => filter_var($body['plan_notify_admin'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'plan_email_subject' => self::sanitizePlanText($body['plan_email_subject'] ?? null, 150),
            'plan_email_body'    => self::sanitizePlanText($body['plan_email_body'] ?? null, 5000),
            'plan_expiry_reminder_days' => self::sanitizeReminderDays($body['plan_expiry_reminder_days'] ?? null),
            'plan_welcome_discussion'   => filter_var($body['plan_welcome_discussion'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'plan_welcome_title' => self::sanitizePlanText($body['plan_welcome_title'] ?? null, 200),
            'plan_welcome_body'  => self::sanitizePlanText($body['plan_welcome_body'] ?? null, 5000),
            'plan_welcome_tag_id'=> self::sanitizeWelcomeTagId($body['plan_welcome_tag_id'] ?? null),
            'plan_welcome_dm'    => self::sanitizePlanText($body['plan_welcome_dm'] ?? null, 5000),
            'plan_grants_product_ids' => self::sanitizeGrantProductIds($body['plan_grants_product_ids'] ?? null),
            'plan_grants_bundle_id'   => self::sanitizeGrantBundleId($body['plan_grants_bundle_id'] ?? null),
            'is_plan'         => filter_var($body['is_plan'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'stripe_price_id' => !empty($body['stripe_price_id']) ? trim((string) $body['stripe_price_id']) : null,
            'stripe_price_id_yearly' => !empty($body['stripe_price_id_yearly']) ? trim((string) $body['stripe_price_id_yearly']) : null,
        ]);

        if ($product->isSubscription() && ! $product->stripe_price_id) {
            try {
                if ($this->stripe->syncStripePrice($product)) $product->save();
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] syncStripePrice (create) failed: '.$e->getMessage());
            }
        }

        if (array_key_exists('tags', $body)) {
            $this->tagSyncer->syncFromString($product, (string) $body['tags']);
        }

        return new JsonResponse(['data' => [
            'id'                => $product->id,
            'stripe_price_id'   => $product->stripe_price_id,
            'stripe_product_id' => $product->stripe_product_id,
        ]], 201);
    }

    /**
     * Grupo a conceder (plano): aceita o id se existir e não for o grupo guest;
     * senão null. Admin-controlled.
     */
    public static function sanitizeGroupId(mixed $raw): ?int
    {
        $id = (int) ($raw ?? 0);
        // Guarda de REJEIÇÃO: o grupo guest nunca pode ser concedido por um plano.
        // (Não é concessão de permissão ao guest — é o oposto. Ver CLAUDE.md §4.)
        // nosemgrep: flarum-v2-guest-permission-grant
        if ($id <= 0 || $id === \Flarum\Group\Group::GUEST_ID) {
            return null;
        }
        return \Flarum\Group\Group::query()->whereKey($id)->exists() ? $id : null;
    }

    /**
     * Lista de grupos a conceder (plano multi): recebe um array, sanitiza cada
     * elemento via sanitizeGroupId (positivo, existe, nunca o guest), descarta os
     * nulos, deduplica. Devolve null quando vazio para a coluna ficar NULL.
     *
     * @return list<int>|null
     */
    public static function sanitizeGroupIds(mixed $raw): ?array
    {
        if (! is_array($raw)) {
            return null;
        }
        $ids = [];
        foreach ($raw as $el) {
            $id = self::sanitizeGroupId($el);
            if ($id !== null) {
                $ids[] = $id;
            }
        }
        $ids = array_values(array_unique($ids));

        return $ids === [] ? null : $ids;
    }

    /**
     * Segredo de assinatura HMAC do webhook (de saída): trim, até 120 chars;
     * vazio vira null. É controlado pelo admin para o endpoint DELE — texto puro
     * aceitável. Nunca exposto via serializeToForum nem logado.
     */
    public static function sanitizeWebhookSecret(mixed $raw): ?string
    {
        $secret = trim((string) ($raw ?? ''));
        if ($secret === '') {
            return null;
        }
        return mb_substr($secret, 0, 120);
    }

    /**
     * Allowlist de eventos do webhook: intersecta com os eventos conhecidos,
     * deduplica. Vazio vira null = dispara todos (compatibilidade).
     *
     * @return list<string>|null
     */
    public static function sanitizeWebhookEvents(mixed $raw): ?array
    {
        if (! is_array($raw)) {
            return null;
        }
        $events = [];
        foreach ($raw as $el) {
            $ev = is_string($el) ? trim($el) : '';
            if ($ev !== '' && in_array($ev, \Ramon\Marketplace\Service\PlanAccessService::WEBHOOK_EVENTS, true)) {
                $events[] = $ev;
            }
        }
        $events = array_values(array_unique($events));

        return $events === [] ? null : $events;
    }

    /**
     * URL de webhook do plano: aceita só http(s), até 500 chars; senão null.
     */
    public static function sanitizeWebhookUrl(mixed $raw): ?string
    {
        $url = trim((string) ($raw ?? ''));
        if ($url === '' || ! preg_match('#^https?://#i', $url)) {
            return null;
        }
        return mb_substr($url, 0, 500);
    }

    /**
     * Texto livre do e-mail de boas-vindas (assunto/corpo): trim e limite de
     * tamanho; vazio vira null para a view cair no texto padrão. Texto puro — a
     * escapagem acontece na blade ({{ }}, §9.4).
     */
    public static function sanitizePlanText(mixed $raw, int $max): ?string
    {
        $text = trim((string) ($raw ?? ''));
        if ($text === '') {
            return null;
        }
        return mb_substr($text, 0, $max);
    }

    /**
     * Dias antes do fim do ciclo para o lembrete de expiração. Aceita 1..365;
     * vazio/<=0 vira null (sem lembrete). Teto evita janela de busca absurda.
     */
    public static function sanitizeReminderDays(mixed $raw): ?int
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        $days = (int) $raw;
        if ($days <= 0) {
            return null;
        }
        return min($days, 365);
    }

    /**
     * Id da tag de boas-vindas (flarum/tags). Aceita só inteiro positivo; vazio
     * /<=0 vira null. A existência da tag é checada no momento de criar a
     * discussão (a extensão pode nem estar instalada aqui).
     */
    public static function sanitizeWelcomeTagId(mixed $raw): ?int
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        $id = (int) $raw;
        return $id > 0 ? $id : null;
    }

    /**
     * Ids de produtos que o plano concede enquanto ativo. Aceita só inteiros
     * positivos que EXISTEM como produto; deduplica. Vazio vira null para a
     * coluna ficar NULL. Admin-controlled, mas a existência é verificada para
     * não persistir lixo.
     *
     * @return list<int>|null
     */
    public static function sanitizeGrantProductIds(mixed $raw): ?array
    {
        if (! is_array($raw)) {
            return null;
        }
        $ids = [];
        foreach ($raw as $el) {
            $id = (int) $el;
            if ($id > 0) {
                $ids[] = $id;
            }
        }
        $ids = array_values(array_unique($ids));
        if ($ids === []) {
            return null;
        }
        $existing = Product::query()->whereIn('id', $ids)->pluck('id')->map(fn ($v) => (int) $v)->all();

        return $existing === [] ? null : array_values($existing);
    }

    /**
     * Id do bundle cujos produtos o plano concede. Aceita só um bundle existente;
     * vazio/inexistente vira null.
     */
    public static function sanitizeGrantBundleId(mixed $raw): ?int
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        $id = (int) $raw;
        if ($id <= 0) {
            return null;
        }
        return \Ramon\Marketplace\Bundle::query()->whereKey($id)->exists() ? $id : null;
    }
}
