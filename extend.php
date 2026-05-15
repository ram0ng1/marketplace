<?php

/*
 * Marketplace — Flarum v2 extension
 * Copyright (c) 2026 Ramon Guilherme
 */

namespace Ramon\Marketplace;

use Flarum\Extend;
use Ramon\Marketplace\Api\Controller as C;
use Ramon\Marketplace\Api\Controller\Admin as A;

// Path base do shop, configurável no admin. Lido via settings com
// fallback seguro — se o container ainda não estiver pronto, usa /shop.
$shopPath = (function (): string {
    try {
        $settings = resolve(\Flarum\Settings\SettingsRepositoryInterface::class);
        $raw = trim((string) $settings->get('marketplace.shop_path', '/shop'));
        if ($raw === '' || $raw === '/') return '/shop';
        if ($raw[0] !== '/') $raw = '/' . $raw;
        // Sanitiza: só letras, dígitos, hífen, slash — tudo em minúsculo.
        $clean = preg_replace('#[^a-z0-9\-/]#', '', strtolower($raw));
        return $clean === '' || $clean === '/' ? '/shop' : rtrim($clean, '/');
    } catch (\Throwable) {
        return '/shop';
    }
})();

// Painel de reembolso pode ser desligado pelo admin. Quando off:
// /my/refund-requests não é registrada (Flarum responde 404 nativo),
// o frontend tira o link do menu, e a API não aceita criar nem listar
// solicitações. Default true (mantém retrocompatível).
$refundsEnabled = (function (): bool {
    try {
        $settings = resolve(\Flarum\Settings\SettingsRepositoryInterface::class);
        return (bool) $settings->get('marketplace.refund_requests_enabled', '1');
    } catch (\Throwable) {
        return true;
    }
})();

// Mesmo padrão pra Composer: se desativado, /my/packages não existe
// (cliente que não usa composer não precisa do menu poluído). Pacotes
// já comprados continuam acessíveis via /api/marketplace/composer/...
// — toggle só afeta a descoberta/UX pública.
$composerEnabled = (function (): bool {
    try {
        $settings = resolve(\Flarum\Settings\SettingsRepositoryInterface::class);
        return (bool) $settings->get('marketplace.composer_enabled', '1');
    } catch (\Throwable) {
        return true;
    }
})();

// GDPR integration: registra MarketplaceUserData se o flarum/gdpr estiver
// instalado. Sem isso, "Exportar meus dados" do gdpr sai incompleto — orders,
// subscriptions, telemetry e logs ficam de fora (violação de GDPR right of
// access — CLAUDE.md §38.11). Gate `class_exists` mantém o extend.php carregável
// quando o admin remover o pacote gdpr depois.
$gdprExtenders = [];
if (class_exists(\Flarum\Gdpr\Extend\UserData::class)) {
    $gdprExtenders[] = (new \Flarum\Gdpr\Extend\UserData())
        ->addType(Gdpr\MarketplaceUserData::class);
}

// Monta o frontend do forum com APENAS a rota do shop configurada.
// Se admin definiu /loja, /shop deixa de existir (404).
$forumFrontend = (new Extend\Frontend('forum'))
    ->js(__DIR__.'/js/dist/forum.js')
    ->css(__DIR__.'/less/forum.less')
    ->route($shopPath, 'marketplace.shop')
    ->route($shopPath . '/category/{slug}', 'marketplace.shop.category');

if ($refundsEnabled) {
    $forumFrontend = $forumFrontend->route('/my/refund-requests', 'marketplace.refund_requests');
}
if ($composerEnabled) {
    $forumFrontend = $forumFrontend->route('/my/packages', 'marketplace.packages');
}

return array_merge($gdprExtenders, [
    (new Extend\ServiceProvider())
        ->register(MarketplaceServiceProvider::class),

    $forumFrontend
        ->route('/extension/{vendor}/{name}', 'marketplace.extension')
        ->route('/item/{slug}', 'marketplace.item')
        ->route('/invite/marketplace/{token}', 'marketplace.invite')
        // Legacy: /product/:id redireciona para URL canônica (extension ou item)
        ->route('/product/{id:[0-9]+}', 'marketplace.product')
        ->route('/cart', 'marketplace.cart')
        ->route('/checkout', 'marketplace.checkout')
        ->route('/checkout/success/{id:[0-9]+}', 'marketplace.checkout.success')
        ->route('/my/orders', 'marketplace.orders')
        ->route('/my/orders/{id:[0-9]+}', 'marketplace.order.detail')
        ->route('/my/downloads', 'marketplace.downloads')
        ->route('/my/ticket/{id:[0-9]+}', 'marketplace.ticket')
        ->route('/my/subscriptions', 'marketplace.subscriptions')
        ->route('/my/marketplace', 'marketplace.account')
        ->route('/bundle/{slug}', 'marketplace.bundle')
        ->content(Frontend\OgMetaContent::class),

    (new Extend\Frontend('admin'))
        ->js(__DIR__.'/js/dist/admin.js')
        ->css(__DIR__.'/less/admin.less'),

    new Extend\Locales(__DIR__.'/locale'),

    (new Extend\Csrf())
        ->exemptRoute('marketplace.stripe.webhook')
        ->exemptRoute('marketplace.composer.packages')
        ->exemptRoute('marketplace.composer.download')
        ->exemptRoute('marketplace.license.check'),

    // ── Public / forum-side API ──────────────────────────────────────────
    (new Extend\Routes('api'))
        // Catalog (public)
        ->get('/marketplace/products', 'marketplace.products.index', C\ListProductsController::class)
        ->get('/marketplace/products/{id:[0-9]+}', 'marketplace.products.show', C\ShowProductController::class)
        ->get('/marketplace/items/{slug}', 'marketplace.products.show_by_slug', C\ShowProductController::class)
        // OG image antes do show (mais específica) — e pattern restringe vendor/name
        // a começar com letra minúscula, pra não colidir com `/products/4/reviews`.
        // Registrada em duas variantes: com e sem `.png` final. Crawlers OG
        // (Facebook, Twitter, Slack, Discord) seguem o Content-Type da
        // resposta, mas alguns preferem extensão na URL pra cache. Em nginx
        // de produção, se houver `location ~* \.png$` interceptando como
        // estático, garanta `try_files $uri @flarum;` ou exclua o path
        // `/api/marketplace/` do bloco.
        ->get('/marketplace/products/{vendor:[a-z][a-z0-9_.-]*}/{name:[a-z][a-z0-9_.-]*}/og.png', 'marketplace.products.og.png', C\OgImageController::class)
        ->get('/marketplace/products/{vendor:[a-z][a-z0-9_.-]*}/{name:[a-z][a-z0-9_.-]*}/og', 'marketplace.products.og', C\OgImageController::class)
        ->get('/marketplace/products/{vendor:[a-z][a-z0-9_.-]*}/{name:[a-z][a-z0-9_.-]*}', 'marketplace.products.show_by_package', C\ShowProductController::class)
        ->get('/marketplace/categories', 'marketplace.categories.index', C\ListCategoriesController::class)

        // Cart (session or user scoped)
        ->get('/marketplace/cart', 'marketplace.cart.show', C\ShowCartController::class)
        ->post('/marketplace/cart/items', 'marketplace.cart.add', C\AddCartItemController::class)
        ->patch('/marketplace/cart/items/{id:[0-9]+}', 'marketplace.cart.update', C\UpdateCartItemController::class)
        ->delete('/marketplace/cart/items/{id:[0-9]+}', 'marketplace.cart.remove', C\RemoveCartItemController::class)
        ->delete('/marketplace/cart', 'marketplace.cart.clear', C\ClearCartController::class)

        // Checkout
        ->post('/marketplace/checkout', 'marketplace.checkout.create', C\CreateCheckoutController::class)
        ->get('/marketplace/checkout/{id:[0-9]+}', 'marketplace.checkout.status', C\OrderStatusController::class)
        ->get('/marketplace/checkout-activation-fields', 'marketplace.checkout.activation-fields', C\GetCheckoutActivationFieldsController::class)

        // Coupons (validação pública via POST no body)
        ->post('/marketplace/coupons/validate', 'marketplace.coupons.validate', C\ValidateCouponController::class)

        // Oembed: metadados de URL de produto pra renderizar card em posts
        ->get('/marketplace/oembed', 'marketplace.oembed', C\OembedController::class)

        // Bundles (catálogo público)
        ->get('/marketplace/bundles', 'marketplace.bundles.index', C\ListBundlesController::class)
        ->get('/marketplace/bundles/{slug}', 'marketplace.bundles.show', C\ShowBundleController::class)

        // Stripe webhook (CSRF isento)
        ->post('/marketplace/stripe/webhook', 'marketplace.stripe.webhook', C\StripeWebhookController::class)

        // User orders
        ->get('/marketplace/my/orders', 'marketplace.my.orders', C\ListMyOrdersController::class)
        ->get('/marketplace/my/orders/{id:[0-9]+}', 'marketplace.my.order', C\ShowOrderController::class)

        // Digital downloads
        ->get('/marketplace/my/downloads', 'marketplace.my.downloads', C\ListDownloadsController::class)
        ->get('/marketplace/download/{orderItem:[0-9]+}', 'marketplace.download', C\DownloadDigitalController::class)
        // Pool: ticket page (autenticada) + magic-link público pro asset
        ->get('/marketplace/my/tickets/{orderItem:[0-9]+}', 'marketplace.my.ticket', C\ShowMyTicketController::class)
        ->get('/marketplace/asset', 'marketplace.asset.download', C\DownloadAssetController::class)

        // Composer packages (HTTP Basic auth via token)
        ->get('/marketplace/composer/packages.json', 'marketplace.composer.packages', C\ComposerPackagesController::class)
        // URL sem extensão `.zip` no final — alguns servidores web (Apache,
        // nginx) bloqueiam URLs terminadas em `.zip` por configurações de
        // proteção de download estático, retornando 404 antes de chegar no
        // PHP. O Composer aceita qualquer URL no `dist.url` desde que o
        // `dist.type: zip` esteja correto no packages.json.
        ->get('/marketplace/composer/download/{orderItem:[0-9]+}', 'marketplace.composer.download', C\ComposerDownloadController::class)

        // License runtime check (público — extensão do cliente bate aqui)
        ->post('/marketplace/license/check', 'marketplace.license.check', C\CheckLicenseController::class)

        // User's Composer tokens (session auth)
        ->get('/marketplace/my/packages', 'marketplace.my.packages', C\ListMyPackagesController::class)
        ->get('/marketplace/my/tokens', 'marketplace.tokens.index', C\ListTokensController::class)
        ->post('/marketplace/my/tokens', 'marketplace.tokens.create', C\CreateTokenController::class)
        ->delete('/marketplace/my/tokens/{id:[0-9]+}', 'marketplace.tokens.revoke', C\RevokeTokenController::class)

        // User's subscriptions
        ->get('/marketplace/my/subscriptions', 'marketplace.my.subscriptions', C\ListMySubscriptionsController::class)
        ->delete('/marketplace/my/subscriptions/{id:[0-9]+}', 'marketplace.my.subscriptions.cancel', C\CancelMySubscriptionController::class)
        ->post('/marketplace/my/subscriptions/{id:[0-9]+}/reactivate', 'marketplace.my.subscriptions.reactivate', C\ReactivateMySubscriptionController::class)

        // Regenerate a revoked license (when plan/purchase is still active)
        ->post('/marketplace/licenses/{scope}/{id:[0-9]+}/regenerate', 'marketplace.licenses.regenerate', C\RegenerateLicenseController::class)

        // Refund requests (cliente)
        ->post('/marketplace/my/orders/{id:[0-9]+}/refund-request', 'marketplace.my.refund_requests.create', C\CreateRefundRequestController::class)
        ->get('/marketplace/my/refund-requests', 'marketplace.my.refund_requests.index', C\ListMyRefundRequestsController::class)

        // Convites para extensões privadas (preview público + claim autenticado)
        ->get('/marketplace/invites/{token}',         'marketplace.invites.show',  C\ShowProductInviteController::class)
        ->post('/marketplace/invites/{token}/claim',  'marketplace.invites.claim', C\ClaimProductInviteController::class)

        // Reviews
        ->get('/marketplace/products/{id:[0-9]+}/reviews', 'marketplace.reviews.index', C\ListReviewsController::class)
        ->post('/marketplace/products/{id:[0-9]+}/reviews', 'marketplace.reviews.create', C\CreateReviewController::class)
        ->delete('/marketplace/reviews/{id:[0-9]+}', 'marketplace.reviews.delete', C\DeleteReviewController::class)

        // ── Admin API ────────────────────────────────────────────────────
        ->get('/marketplace/admin/stats', 'marketplace.admin.stats', A\DashboardStatsController::class)
        ->get('/marketplace/admin/activity', 'marketplace.admin.activity', A\ActivityFeedController::class)

        ->get('/marketplace/admin/products', 'marketplace.admin.products.index', A\ListProductsAdminController::class)
        ->post('/marketplace/admin/products', 'marketplace.admin.products.create', A\CreateProductController::class)
        ->patch('/marketplace/admin/products/{id:[0-9]+}', 'marketplace.admin.products.update', A\UpdateProductController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}', 'marketplace.admin.products.delete', A\DeleteProductController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/image', 'marketplace.admin.products.image', A\UploadProductImageController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/screenshots', 'marketplace.admin.products.screenshots.add', A\ProductScreenshotsController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}/screenshots', 'marketplace.admin.products.screenshots.remove', A\ProductScreenshotsController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/file', 'marketplace.admin.products.file', A\UploadDigitalFileController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}/file', 'marketplace.admin.products.file.delete', A\DeleteDigitalFileController::class)
        // Pool de arquivos únicos por comprador (modo unique_per_buyer)
        ->get('/marketplace/admin/products/{id:[0-9]+}/assets', 'marketplace.admin.products.assets.index', A\ListAssetsController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/assets', 'marketplace.admin.products.assets.upload', A\UploadAssetController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}/assets/{asset:[0-9]+}', 'marketplace.admin.products.assets.delete', A\DeleteAssetController::class)
        ->get('/marketplace/admin/products/{id:[0-9]+}/versions', 'marketplace.admin.versions.index', A\ListVersionsController::class)
        ->patch('/marketplace/admin/products/{product:[0-9]+}/versions/{version}', 'marketplace.admin.versions.update', A\UpdateVersionController::class)
        ->delete('/marketplace/admin/products/{product:[0-9]+}/versions/{version}', 'marketplace.admin.versions.delete', A\DeleteVersionController::class)
        ->get('/marketplace/admin/products/{product:[0-9]+}/versions/{version}/download', 'marketplace.admin.versions.download', A\DownloadVersionController::class)

        ->get('/marketplace/admin/categories', 'marketplace.admin.categories.index', A\ListCategoriesAdminController::class)
        ->post('/marketplace/admin/categories', 'marketplace.admin.categories.create', A\CreateCategoryController::class)
        ->patch('/marketplace/admin/categories/{id:[0-9]+}', 'marketplace.admin.categories.update', A\UpdateCategoryController::class)
        ->delete('/marketplace/admin/categories/{id:[0-9]+}', 'marketplace.admin.categories.delete', A\DeleteCategoryController::class)

        ->get('/marketplace/admin/orders', 'marketplace.admin.orders.index', A\ListOrdersAdminController::class)
        ->get('/marketplace/admin/orders/{id:[0-9]+}', 'marketplace.admin.orders.show', A\ShowOrderAdminController::class)
        ->patch('/marketplace/admin/orders/{id:[0-9]+}', 'marketplace.admin.orders.update', A\UpdateOrderStatusController::class)
        ->patch('/marketplace/admin/order-items/{id:[0-9]+}/download', 'marketplace.admin.order-items.download', A\AdjustDownloadController::class)

        ->get('/marketplace/admin/subscriptions', 'marketplace.admin.subscriptions.index', A\ListSubscriptionsController::class)
        ->delete('/marketplace/admin/subscriptions/{id:[0-9]+}', 'marketplace.admin.subscriptions.cancel', A\CancelSubscriptionController::class)
        ->post('/marketplace/admin/subscriptions/{id:[0-9]+}/reactivate', 'marketplace.admin.subscriptions.reactivate', A\ReactivateSubscriptionController::class)
        ->post('/marketplace/admin/subscriptions',                'marketplace.admin.subscriptions.create', A\CreateManualSubscriptionController::class)
        ->get('/marketplace/admin/products/{id:[0-9]+}/access', 'marketplace.admin.products.access', A\ProductAccessController::class)

        // Extensões privadas: invites + grants diretos
        ->get('/marketplace/admin/products/{id:[0-9]+}/invites',                'marketplace.admin.products.invites.index',   A\ListProductInvitesController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/invites',               'marketplace.admin.products.invites.create',  A\CreateProductInviteController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}/invites/{iid:[0-9]+}', 'marketplace.admin.products.invites.revoke', A\RevokeProductInviteController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/grants',                'marketplace.admin.products.grants.create',   A\CreateProductGrantController::class)

        ->get('/marketplace/admin/packages', 'marketplace.admin.packages.index', A\ListPackagesAdminController::class)

        ->get('/marketplace/admin/licenses', 'marketplace.admin.licenses.index', A\ListLicensesController::class)
        ->post('/marketplace/admin/licenses', 'marketplace.admin.licenses.create', A\CreateLicenseController::class)
        ->post('/marketplace/admin/licenses/check-now', 'marketplace.admin.licenses.check_now', A\CheckNowLicensesController::class)
        ->post('/marketplace/admin/stripe/resync', 'marketplace.admin.stripe.resync', A\ResyncStripeController::class)
        ->patch('/marketplace/admin/licenses/{scope}/{id:[0-9]+}', 'marketplace.admin.licenses.update', A\RevokeLicenseController::class)

        // Refund requests (admin)
        ->get('/marketplace/admin/refund-requests', 'marketplace.admin.refund_requests.index', A\ListRefundRequestsController::class)
        ->patch('/marketplace/admin/refund-requests/{id:[0-9]+}', 'marketplace.admin.refund_requests.decide', A\DecideRefundRequestController::class)

        ->get('/marketplace/admin/customers', 'marketplace.admin.customers.index', A\ListCustomersController::class)
        ->get('/marketplace/admin/customers/{id:[0-9]+}/notifications', 'marketplace.admin.customers.notifications', A\ListUserNotificationsController::class)

        // Coupons (admin CRUD)
        ->get('/marketplace/admin/coupons',                          'marketplace.admin.coupons.index',  A\ListCouponsController::class)
        ->post('/marketplace/admin/coupons',                         'marketplace.admin.coupons.create', A\CreateCouponController::class)
        ->patch('/marketplace/admin/coupons/{id:[0-9]+}',            'marketplace.admin.coupons.update', A\UpdateCouponController::class)
        ->delete('/marketplace/admin/coupons/{id:[0-9]+}',           'marketplace.admin.coupons.delete', A\DeleteCouponController::class)

        // Bundles (admin CRUD)
        ->get('/marketplace/admin/bundles',                          'marketplace.admin.bundles.index',  A\ListBundlesController::class)
        ->post('/marketplace/admin/bundles',                         'marketplace.admin.bundles.create', A\CreateBundleController::class)
        ->patch('/marketplace/admin/bundles/{id:[0-9]+}',            'marketplace.admin.bundles.update', A\UpdateBundleController::class)
        ->delete('/marketplace/admin/bundles/{id:[0-9]+}',           'marketplace.admin.bundles.delete', A\DeleteBundleController::class)
        ->post('/marketplace/admin/bundles/{id:[0-9]+}/image',       'marketplace.admin.bundles.image',  A\UploadBundleImageController::class)

        // Manual activation: campos template por produto
        ->get('/marketplace/admin/activation-fields',                'marketplace.admin.activation-fields.index',  A\GetActivationFieldsController::class)
        ->post('/marketplace/admin/activation-fields',               'marketplace.admin.activation-fields.save',   A\SaveActivationFieldsController::class)
        ->post('/marketplace/admin/activation-field-image',          'marketplace.admin.activation-field-image.upload', A\UploadActivationFieldImageController::class)

        // Manual activation: ativação por pedido
        ->get('/marketplace/admin/order-activation',                 'marketplace.admin.order-activation.show',    A\GetOrderActivationController::class)
        ->post('/marketplace/admin/order-activation',                'marketplace.admin.order-activation.save',    A\SaveOrderActivationController::class)
        ->get('/marketplace/admin/manual-activations',               'marketplace.admin.manual-activations.index', A\ListManualActivationsController::class)

        // ── License protection (Camada 5: controle multi-domínio + telemetria)
        ->get('/marketplace/admin/licenses/by-key/{key}',                       'marketplace.admin.licenses.show',            A\ShowLicenseController::class)
        ->post('/marketplace/admin/licenses/by-key/{key}/domains',              'marketplace.admin.licenses.domains.add',     A\AddLicenseDomainController::class)
        ->delete('/marketplace/admin/licenses/by-key/{key}/domains/{id:[0-9]+}', 'marketplace.admin.licenses.domains.remove', A\RemoveLicenseDomainController::class)
        ->patch('/marketplace/admin/licenses/by-key/{key}/domains/{id:[0-9]+}', 'marketplace.admin.licenses.domains.toggle',  A\ToggleLicenseDomainController::class)

        // Manual activation: upload de imagem (legado — anexava ao value, não usado pela UI atual)
        ->post('/marketplace/admin/activation-image',                'marketplace.admin.activation-image.upload',  A\UploadActivationImageController::class),

    (new Extend\Settings())
        ->default('marketplace.store_name',                'Marketplace')
        ->default('marketplace.currency',                  'BRL')
        ->default('marketplace.currency_symbol',           'R$')
        ->default('marketplace.currency_position',         'before')
        ->default('marketplace.decimal_separator',         ',')
        ->default('marketplace.thousand_separator',        '.')
        ->default('marketplace.free_shipping_over',        '500.00')
        ->default('marketplace.default_shipping_cost',     '0.00')
        ->default('marketplace.stripe_enabled',            '0')
        ->default('marketplace.stripe_mode',               'test')
        ->default('marketplace.stripe_publishable_key',    '')
        ->default('marketplace.stripe_secret_key',         '')
        // Key Stripe do modo "anterior" — usada como fallback quando uma
        // operação (cancelar sub, refund, etc.) falha com `resource_missing`
        // porque o recurso existe no outro modo (test↔live). Admin paste a
        // key alternativa quando migra de test pra live (ou vice-versa).
        ->default('marketplace.stripe_secret_key_alt',     '')
        ->default('marketplace.stripe_webhook_secret',     '')
        ->default('marketplace.stripe_fee_passthrough',    '0')
        ->default('marketplace.stripe_fee_percent',        '3.99')
        ->default('marketplace.stripe_fee_fixed',          '0.40')
        ->default('marketplace.email_renewal_enabled',        '1')
        ->default('marketplace.email_expired_enabled',        '1')
        ->default('marketplace.email_welcome_enabled',        '0')
        ->default('marketplace.email_activation_enabled',     '1')
        // Embed: links de produto colados em posts viram card visual.
        ->default('marketplace.embed_enabled',                '1')
        // ── Camadas de proteção da extensão (anti-pirataria) ──────────
        // Quantos domínios distintos uma mesma license_key pode autorizar.
        // Default 3 = cobre dev + staging + prod do mesmo cliente. Acima
        // disso, /license/check rejeita e admin é alertado.
        ->default('marketplace.license_max_domains',          '3')
        // Janela (horas) pra heurística "vazamento detectado": se mais
        // domínios surgirem que o limite nessa janela, sinal de share.
        ->default('marketplace.license_suspicious_window_h',  '24')
        // TTL do payload server-side (Camada 1) em segundos. Cliente
        // recebe um payload válido por essa duração; renova no próximo
        // /license/check após expirar.
        ->default('marketplace.license_payload_ttl',          '3600')
        // Permite que o cliente clique em "Regenerar chave" no /my/. Quando
        // desligado, toda rotação obriga ele a contatar o suporte (admin
        // usa "Reativar" que limpa revoked_by_admin e gera nova chave).
        ->default('marketplace.allow_self_regenerate',        '1')
        // Reembolso: cliente pode abrir solicitação no painel /my/orders.
        // Janela em dias contada do paid_at; após isso, botão some.
        ->default('marketplace.refund_requests_enabled',      '1')
        ->default('marketplace.refund_request_window_days',   '14')
        ->default('marketplace.email_renewal_days_before',    '3')
        ->default('marketplace.allow_reviews',             '1')
        ->default('marketplace.require_purchase_to_review','1')
        ->default('marketplace.physical_enabled',          '1')
        ->default('marketplace.digital_enabled',           '1')
        ->default('marketplace.pool_enabled',              '1')
        // Composer/Packagist: subtipo de digital. Quando off, oculta da
        // loja pacotes com package_name preenchido (mas mantém digitais
        // "regulares" — arquivo ZIP — e tickets pool intactos).
        ->default('marketplace.composer_enabled',          '1')
        // TTL (segundos) do link assinado de download de asset pool. URL
        // do QR é regenerada toda vez que o buyer abre /my/ticket — link
        // antigo expira pra não vazar (e.g. screenshot compartilhado).
        ->default('marketplace.ticket_link_ttl',           '360')
        ->default('marketplace.auto_create_user',          '0')
        ->default('marketplace.shop_path',                 '/shop')
        // Taxa de câmbio BRL → USD pra exibição em locales en/*. Loja segue
        // armazenando preço em BRL; o front converte na hora de exibir.
        // Stripe ainda cobra na moeda configurada em marketplace.currency.
        ->default('marketplace.fx_usd',                    '0.20')
        // Janela de retenção de license_telemetry. Diário, PurgeTelemetryCommand
        // apaga rows mais velhas que isso (GDPR storage limitation).
        ->default('marketplace.telemetry_retain_days',     '90')
        // Confiar em X-Forwarded-For/CF-Connecting-IP/X-Real-IP no
        // ClientIp::resolve. Default OFF — só liga se trustedProxies do
        // config.php está configurado corretamente (senão atacante spoofa).
        ->default('marketplace.trust_forwarded_for',       '0')
        ->serializeToForum('marketplace_store_name',             'marketplace.store_name')
        ->serializeToForum('marketplace_shop_path',              'marketplace.shop_path')
        ->serializeToForum('marketplace_physical_enabled',       'marketplace.physical_enabled', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_digital_enabled',        'marketplace.digital_enabled',  fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_pool_enabled',           'marketplace.pool_enabled',     fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_composer_enabled',       'marketplace.composer_enabled', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_embed_enabled',          'marketplace.embed_enabled',    fn ($v) => (bool) $v)
        // refund_requests_enabled é OK expor — o frontend precisa pra
        // esconder o link no menu de cliente. allow_self_regenerate e
        // refund_request_window_days foram MOVIDOS pra checks server-side
        // (CLAUDE.md §21/§38.4) — não precisam aparecer no bootstrap; o
        // backend retorna `can_regenerate` e `can_request_refund` per-row
        // nas listagens de orders/subscriptions.
        ->serializeToForum('marketplace_refund_requests_enabled', 'marketplace.refund_requests_enabled', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_currency',               'marketplace.currency')
        ->serializeToForum('marketplace_currency_symbol',        'marketplace.currency_symbol')
        ->serializeToForum('marketplace_currency_position',      'marketplace.currency_position')
        ->serializeToForum('marketplace_decimal_separator',      'marketplace.decimal_separator')
        ->serializeToForum('marketplace_thousand_separator',     'marketplace.thousand_separator')
        ->serializeToForum('marketplace_free_shipping_over',     'marketplace.free_shipping_over')
        ->serializeToForum('marketplace_stripe_enabled',         'marketplace.stripe_enabled', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_stripe_publishable_key', 'marketplace.stripe_publishable_key')
        ->serializeToForum('marketplace_allow_reviews',          'marketplace.allow_reviews', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_stripe_fee_passthrough', 'marketplace.stripe_fee_passthrough', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_stripe_fee_percent',     'marketplace.stripe_fee_percent', fn ($v) => (float) $v)
        ->serializeToForum('marketplace_stripe_fee_fixed',       'marketplace.stripe_fee_fixed',   fn ($v) => (float) $v)
        ->serializeToForum('marketplace_fx_usd',                 'marketplace.fx_usd',             fn ($v) => (float) $v),

    // Scheduler server-side: sincroniza assinaturas com Stripe e revoga
    // licenças expiradas a cada minuto. Requer cron do sistema chamando
    // `php flarum schedule:run` a cada minuto no servidor do marketplace.
    (new Extend\Console())
        ->command(Console\SyncLicensesCommand::class)
        ->command(Console\DebugPackagesCommand::class)
        ->command(Console\DebugShopPathCommand::class)
        ->command(Console\SendRemindersCommand::class)
        ->command(Console\CleanupZipsCommand::class)
        ->command(Console\PurgeTelemetryCommand::class)
        ->schedule(Console\PurgeTelemetryCommand::class, function ($event) {
            // 04:00 — depois do cleanup de ZIPs. Apaga rows de telemetry
            // mais velhas que `marketplace.telemetry_retain_days`.
            $event->dailyAt('04:00')->withoutOverlapping();
        })
        ->schedule(Console\SyncLicensesCommand::class, function ($event) {
            // Roda a cada hora — antes era every minute, mas pra fluxos
            // de revogação/expiração isso é overkill (Stripe webhook
            // entrega eventos em tempo real; o sync é fallback de
            // reconciliação). Admin pode forçar via "Verificar agora"
            // na tela de Licenças.
            $event->hourly()->withoutOverlapping();
        })
        ->schedule(Console\SendRemindersCommand::class, function ($event) {
            // Diariamente às 09:00 (UTC-3 do servidor) — manda reminders
            // de renovação e avisos de expiração.
            $event->dailyAt('09:00')->withoutOverlapping();
        })
        ->schedule(Console\CleanupZipsCommand::class, function ($event) {
            // Madrugada — apaga ZIPs personalizados com mais de 7 dias do
            // cache em storage/marketplace/personalized. Próximo download
            // recria sob demanda.
            $event->dailyAt('03:00')->withoutOverlapping();
        }),
]);
