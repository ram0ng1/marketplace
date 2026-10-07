<?php

/*
 * Marketplace — Flarum v2 extension
 * Copyright (c) 2026 Ramon Guilherme
 */

namespace Ramon\Marketplace;

use Flarum\Extend;
use Ramon\Marketplace\Api\Controller as C;
use Ramon\Marketplace\Api\Controller\Admin as A;

/**
 * extend.php é o manifesto parseado uma vez no boot do Flarum. Como o
 * container já existe nessa fase, mas service providers ainda não rodaram,
 * as settings usadas para registrar rotas (`$shopPath` precisa existir em
 * parse-time) vêm de um snapshot construído por BootSettings.
 *
 * Tradeoff conhecido: esse snapshot acopla-se à classe concreta do container
 * (`Illuminate\Container\Container::getInstance()`), inevitável antes do DI
 * cycle. O acesso concreto fica ISOLADO em BootSettings::fromGlobalContainer();
 * nenhum outro arquivo da extensão (este incluído) pode chamar getInstance()
 * — há um teste de guarda para isso. Revisar se o Flarum expuser um acesso ao
 * container via contrato em parse-time.
 */
$boot = Support\BootSettings::fromGlobalContainer();
$shopPath        = $boot->shopPath();
$refundsEnabled  = $boot->refundsEnabled();
$composerEnabled = $boot->composerEnabled();
$plansEnabled    = $boot->plansEnabled();
$debugMode       = $boot->debugMode();

$gdprExtenders = [];
if (class_exists(\Flarum\Gdpr\Extend\UserData::class)) {
    $gdprExtenders[] = (new \Flarum\Gdpr\Extend\UserData())
        ->addType(Gdpr\MarketplaceUserData::class);
}

$forumFrontend = (new Extend\Frontend('forum'))
    ->js(__DIR__.'/js/dist/forum.js')
    ->jsDirectory(__DIR__.'/js/dist/forum')
    ->css(__DIR__.'/less/forum.less')
    ->route($shopPath, 'marketplace.shop')
    ->route($shopPath . '/category/{slug}', 'marketplace.shop.category');

if ($shopPath !== '/shop') {
    $forumFrontend = $forumFrontend
        ->route('/shop', 'marketplace.shop.legacy')
        ->route('/shop/category/{slug}', 'marketplace.shop.legacy.category');
}

if ($refundsEnabled) {
    $forumFrontend = $forumFrontend->route('/my/refund-requests', 'marketplace.refund_requests');
}
if ($composerEnabled) {
    $forumFrontend = $forumFrontend->route('/my/packages', 'marketplace.packages');
}
// /plans só é registrada quando planos E assinaturas estão ligados (um plano
// é vendido como assinatura). Sem registro, /plans retorna o 404 nativo do
// Flarum em vez de carregar o SPA e mostrar um estado de erro. /my/subscriptions
// NÃO é afetada: assinantes continuam gerenciando os planos ativos.
if ($plansEnabled) {
    $forumFrontend = $forumFrontend->route('/plans', 'marketplace.plans');
}

return array_merge($gdprExtenders, [
    (new Extend\ServiceProvider())
        ->register(MarketplaceServiceProvider::class),

    (new Extend\Filesystem())
        ->disk('marketplace-public', Filesystem\MarketplacePublicDisk::class)
        ->disk('marketplace-private', Filesystem\MarketplacePrivateDisk::class)
        ->disk('marketplace-cache', Filesystem\MarketplaceCacheDisk::class),

    (new Extend\Event())
        ->listen(\Flarum\Settings\Event\Saved::class, Listener\ClearCacheOnShopPathChange::class),

    $forumFrontend
        ->route('/extension/{vendor}/{name}', 'marketplace.extension')
        ->route('/item/{slug}', 'marketplace.item')
        ->route('/invite/marketplace/{token}', 'marketplace.invite')
        ->route('/product/{id:[0-9]+}', 'marketplace.product')
        ->route('/cart', 'marketplace.cart')
        ->route('/checkout', 'marketplace.checkout')
        ->route('/checkout/success/{id:[0-9]+}', 'marketplace.checkout.success')
        ->route('/my/orders', 'marketplace.orders')
        ->route('/my/orders/{id:[0-9]+}', 'marketplace.order.detail')
        ->route('/my/downloads', 'marketplace.downloads')
        ->route('/my/store', 'marketplace.store')
        ->route('/my/products', 'marketplace.my_products')
        ->route('/my/coupons', 'marketplace.my_coupons')
        ->route('/gift-cards', 'marketplace.gift_cards')
        ->route('/my/messages', 'marketplace.messages')
        ->route('/my/messages/{id:[0-9]+}', 'marketplace.conversation')
        ->route('/courses', 'marketplace.courses_store')
        ->route('/my/courses', 'marketplace.my_courses')
        ->route('/my/courses/{id:[0-9]+}', 'marketplace.course')
        ->route('/my/ticket/{id:[0-9]+}', 'marketplace.ticket')
        ->route('/my/subscriptions', 'marketplace.subscriptions')
        ->route('/my/wishlist', 'marketplace.wishlist')
        ->route('/collections', 'marketplace.collections')
        ->route('/collection/{slug}', 'marketplace.collection')
        ->route('/my/marketplace', 'marketplace.account')
        ->route('/bundle/{slug}', 'marketplace.bundle')
        ->content(Frontend\OgMetaContent::class)
        ->content(Frontend\PreloadPageData::class),

    (new Extend\Frontend('admin'))
        ->js(__DIR__.'/js/dist/admin.js')
        ->jsDirectory(__DIR__.'/js/dist/admin')
        ->css(__DIR__.'/less/admin.less'),

    new Extend\Locales(__DIR__.'/locale'),

    (new Extend\View())
        ->namespace('ramon-marketplace', __DIR__.'/resources/views'),

    (new Extend\Notification())
        ->type(Notification\SellerApprovedBlueprint::class, ['alert'])
        ->type(Notification\SellerVerifiedBlueprint::class, ['alert'])
        ->type(Notification\SellerReviewApprovedBlueprint::class, ['alert'])
        ->type(Notification\PlanActivatedBlueprint::class, ['alert', 'email'])
        ->type(Notification\PlanCancelledBlueprint::class, ['alert', 'email'])
        ->type(Notification\PlanExpiringBlueprint::class, ['alert', 'email'])
        ->type(Notification\PlanSubscribedAdminBlueprint::class, ['alert', 'email'])
        ->type(Notification\ProductVersionBlueprint::class, ['alert', 'email'])
        ->type(Notification\PriceDropBlueprint::class, ['alert', 'email'])
        ->type(Notification\AbandonedCartBlueprint::class, ['alert', 'email'])
        ->type(Notification\NewMessageBlueprint::class, ['alert', 'email'])
        ->type(Notification\ProductRemovedBlueprint::class, ['alert', 'email']),

    (new Extend\Post())
        ->type(Post\ProductBumpedPost::class),

    (new Extend\Csrf())
        ->exemptRoute('marketplace.stripe.webhook')
        ->exemptRoute('marketplace.github.webhook')
        ->exemptRoute('marketplace.composer.packages')
        ->exemptRoute('marketplace.composer.download')
        ->exemptRoute('marketplace.license.check'),

    (new Extend\Middleware('api'))
        ->add(Http\SellersGateMiddleware::class)
        ->add(Http\FeatureGateMiddleware::class),

    (new Extend\Routes('api'))
        ->get('/marketplace/products', 'marketplace.products.index', C\ListProductsController::class)
        ->get('/marketplace/products/{id:[0-9]+}', 'marketplace.products.show', C\ShowProductController::class)
        ->get('/marketplace/products/{id:[0-9]+}/related', 'marketplace.products.related', C\RelatedProductsController::class)
        ->get('/marketplace/order-bumps', 'marketplace.order_bumps', C\OrderBumpsController::class)
        ->get('/marketplace/items/{slug}', 'marketplace.products.show_by_slug', C\ShowProductController::class)
        ->get('/marketplace/products/{vendor:[a-z][a-z0-9_.-]*}/{name:[a-z][a-z0-9_.-]*}/og.png', 'marketplace.products.og.png', C\OgImageController::class)
        ->get('/marketplace/products/{vendor:[a-z][a-z0-9_.-]*}/{name:[a-z][a-z0-9_.-]*}/og', 'marketplace.products.og', C\OgImageController::class)
        ->get('/marketplace/products/{vendor:[a-z][a-z0-9_.-]*}/{name:[a-z][a-z0-9_.-]*}', 'marketplace.products.show_by_package', C\ShowProductController::class)
        ->get('/marketplace/categories', 'marketplace.categories.index', C\ListCategoriesController::class)
        ->get('/marketplace/tags', 'marketplace.tags.index', C\ListTagsController::class)
        ->get('/marketplace/collections', 'marketplace.collections.index', C\ListCollectionsController::class)
        ->get('/marketplace/collections/{slug}', 'marketplace.collections.show', C\ShowCollectionController::class)
        ->get('/marketplace/plans', 'marketplace.plans.index', C\ListPlansController::class)

        ->get('/marketplace/cart', 'marketplace.cart.show', C\ShowCartController::class)
        ->post('/marketplace/cart/items', 'marketplace.cart.add', C\AddCartItemController::class)
        ->patch('/marketplace/cart/items/{id:[0-9]+}', 'marketplace.cart.update', C\UpdateCartItemController::class)
        ->delete('/marketplace/cart/items/{id:[0-9]+}', 'marketplace.cart.remove', C\RemoveCartItemController::class)
        ->delete('/marketplace/cart', 'marketplace.cart.clear', C\ClearCartController::class)

        ->post('/marketplace/checkout', 'marketplace.checkout.create', C\CreateCheckoutController::class)
        ->get('/marketplace/checkout/{id:[0-9]+}', 'marketplace.checkout.status', C\OrderStatusController::class)
        ->get('/marketplace/checkout-activation-fields', 'marketplace.checkout.activation-fields', C\GetCheckoutActivationFieldsController::class)

        ->post('/marketplace/coupons/validate', 'marketplace.coupons.validate', C\ValidateCouponController::class)
        ->post('/marketplace/gift-cards/check', 'marketplace.giftcards.check', C\CheckGiftCardController::class)

        ->get('/marketplace/oembed', 'marketplace.oembed', C\OembedController::class)

        ->get('/marketplace/bundles', 'marketplace.bundles.index', C\ListBundlesController::class)
        ->get('/marketplace/bundles/{slug}', 'marketplace.bundles.show', C\ShowBundleController::class)

        ->post('/marketplace/stripe/webhook', 'marketplace.stripe.webhook', C\StripeWebhookController::class)
        ->post('/marketplace/github/webhook', 'marketplace.github.webhook', C\GithubWebhookController::class)

        ->get('/marketplace/my/orders', 'marketplace.my.orders', C\ListMyOrdersController::class)
        ->get('/marketplace/my/orders/{id:[0-9]+}', 'marketplace.my.order', C\ShowOrderController::class)

        ->get('/marketplace/my/downloads', 'marketplace.my.downloads', C\ListDownloadsController::class)
        ->get('/marketplace/download/{orderItem:[0-9]+}', 'marketplace.download', C\DownloadDigitalController::class)
        ->get('/marketplace/my/tickets/{orderItem:[0-9]+}', 'marketplace.my.ticket', C\ShowMyTicketController::class)
        ->get('/marketplace/asset', 'marketplace.asset.download', C\DownloadAssetController::class)

        ->get('/marketplace/my/stats', 'marketplace.my.stats', C\ListMyStatsController::class)
        ->get('/marketplace/my/seller-stats', 'marketplace.my.seller_stats', C\SellerStatsController::class)

        ->get('/marketplace/my/wishlist', 'marketplace.my.wishlist', C\ListMyWishlistController::class)
        ->post('/marketplace/my/wishlist', 'marketplace.my.wishlist.add', C\AddWishlistController::class)
        ->delete('/marketplace/my/wishlist/{id:[0-9]+}', 'marketplace.my.wishlist.remove', C\RemoveWishlistController::class)
        ->get('/marketplace/my/sales-export', 'marketplace.my.sales_export', C\SellerSalesExportController::class)

        ->get('/marketplace/my/coupons', 'marketplace.my.coupons.index', C\ListMyCouponsController::class)
        ->post('/marketplace/my/coupons', 'marketplace.my.coupons.create', C\SaveMyCouponController::class)
        ->patch('/marketplace/my/coupons/{id:[0-9]+}', 'marketplace.my.coupons.update', C\SaveMyCouponController::class)
        ->delete('/marketplace/my/coupons/{id:[0-9]+}', 'marketplace.my.coupons.delete', C\DeleteMyCouponController::class)

        ->get('/marketplace/my/conversations', 'marketplace.my.conversations.index', C\ListMyConversationsController::class)
        ->get('/marketplace/my/conversations/{id:[0-9]+}', 'marketplace.my.conversations.show', C\ShowConversationController::class)
        ->get('/marketplace/my/conversations/{id:[0-9]+}/attachment/{name}', 'marketplace.my.conversations.attachment', C\ShowConversationAttachmentController::class)
        ->post('/marketplace/my/conversations', 'marketplace.my.conversations.send', C\SendMessageController::class)

        ->get('/marketplace/gift-cards/mine', 'marketplace.giftcards.mine', C\ListMyGiftCardsController::class)
        ->post('/marketplace/gift-cards/purchase', 'marketplace.giftcards.purchase', C\PurchaseGiftCardController::class)

        ->get('/marketplace/my/store', 'marketplace.my.store.show', C\ShowMyStoreController::class)
        ->post('/marketplace/my/store', 'marketplace.my.store.create', C\SaveMyStoreController::class)
        ->patch('/marketplace/my/store', 'marketplace.my.store.update', C\SaveMyStoreController::class)
        ->post('/marketplace/my/store/logo', 'marketplace.my.store.logo', C\UploadMyStoreLogoController::class)

        ->get('/marketplace/my/products', 'marketplace.my.products.index', C\ListMyProductsController::class)
        ->post('/marketplace/my/products', 'marketplace.my.products.create', C\SaveMyProductController::class)
        ->patch('/marketplace/my/products/{id:[0-9]+}', 'marketplace.my.products.update', C\SaveMyProductController::class)
        ->delete('/marketplace/my/products/{id:[0-9]+}', 'marketplace.my.products.delete', C\DeleteMyProductController::class)
        ->post('/marketplace/my/products/{id:[0-9]+}/bump', 'marketplace.my.products.bump', C\BumpProductController::class)
        ->post('/marketplace/my/products/{id:[0-9]+}/file', 'marketplace.my.products.file', C\UploadMyProductFileController::class)
        ->delete('/marketplace/my/products/{id:[0-9]+}/file', 'marketplace.my.products.file.delete', C\DeleteMyProductFileController::class)
        ->post('/marketplace/my/products/{id:[0-9]+}/screenshots', 'marketplace.my.products.screenshots.add', C\MyProductScreenshotsController::class)
        ->delete('/marketplace/my/products/{id:[0-9]+}/screenshots', 'marketplace.my.products.screenshots.remove', C\MyProductScreenshotsController::class)
        ->post('/marketplace/my/products/{id:[0-9]+}/image', 'marketplace.my.products.image', C\UploadMyProductImageController::class)
        ->post('/marketplace/my/products/{id:[0-9]+}/github/import', 'marketplace.my.products.github.import', C\ImportMyProductGithubReleasesController::class)

        ->get('/marketplace/seller-github/authorize', 'marketplace.seller_github.authorize', C\SellerGithubAuthorizeController::class)
        ->get('/marketplace/seller-github/callback', 'marketplace.seller_github.callback', C\SellerGithubCallbackController::class)
        ->get('/marketplace/seller-github/status', 'marketplace.seller_github.status', C\SellerGithubStatusController::class)
        ->get('/marketplace/seller-github/repos', 'marketplace.seller_github.repos', C\SellerGithubReposController::class)
        ->post('/marketplace/seller-github/disconnect', 'marketplace.seller_github.disconnect', C\SellerGithubDisconnectController::class)

        ->get('/marketplace/connect/authorize', 'marketplace.connect.authorize', C\StripeConnectAuthorizeController::class)
        ->get('/marketplace/connect/callback', 'marketplace.connect.callback', C\StripeConnectCallbackController::class)
        ->get('/marketplace/connect/status', 'marketplace.connect.status', C\StripeConnectStatusController::class)
        ->post('/marketplace/connect/disconnect', 'marketplace.connect.disconnect', C\StripeConnectDisconnectController::class)
        ->post('/marketplace/connect/refresh', 'marketplace.connect.refresh', C\StripeConnectRefreshController::class)

        ->get('/marketplace/sellers/by-user/{id:[0-9]+}', 'marketplace.sellers.byuser', C\ShowSellerStoreController::class)
        ->get('/marketplace/users/{id:[0-9]+}/reviews', 'marketplace.users.reviews', C\ListUserReviewsController::class)
        ->post('/marketplace/sellers/{id:[0-9]+}/reviews', 'marketplace.sellers.reviews.create', C\CreateSellerReviewController::class)
        ->delete('/marketplace/seller-reviews/{id:[0-9]+}', 'marketplace.seller_reviews.delete', C\DeleteSellerReviewUserController::class)
        ->post('/marketplace/seller-reviews/{id:[0-9]+}/reply', 'marketplace.seller_reviews.reply', C\SellerReviewReplyController::class)

        ->get('/marketplace/courses-store', 'marketplace.courses.store', C\ListCourseProductsController::class)
        ->get('/marketplace/my/courses', 'marketplace.my.courses', C\ListMyCoursesController::class)
        ->get('/marketplace/courses/{id:[0-9]+}', 'marketplace.courses.show', C\ShowMyCourseController::class)
        ->post('/marketplace/courses/{id:[0-9]+}/lessons/{lid:[0-9]+}/progress', 'marketplace.courses.lessons.progress', C\RecordLessonProgressController::class)
        ->post('/marketplace/courses/{id:[0-9]+}/lessons/{lid:[0-9]+}/unlock', 'marketplace.courses.lessons.unlock', C\UnlockLessonController::class)
        ->get('/marketplace/course-video', 'marketplace.course.video', C\DownloadLessonVideoController::class)

        ->get('/marketplace/composer/packages.json', 'marketplace.composer.packages', C\ComposerPackagesController::class)
        ->get('/marketplace/composer/download/{orderItem:[0-9]+}', 'marketplace.composer.download', C\ComposerDownloadController::class)

        ->post('/marketplace/license/check', 'marketplace.license.check', C\CheckLicenseController::class)

        ->get('/marketplace/my/packages', 'marketplace.my.packages', C\ListMyPackagesController::class)
        ->get('/marketplace/my/tokens', 'marketplace.tokens.index', C\ListTokensController::class)
        ->post('/marketplace/my/tokens', 'marketplace.tokens.create', C\CreateTokenController::class)
        ->delete('/marketplace/my/tokens/{id:[0-9]+}', 'marketplace.tokens.revoke', C\RevokeTokenController::class)

        ->get('/marketplace/my/subscriptions', 'marketplace.my.subscriptions', C\ListMySubscriptionsController::class)
        ->delete('/marketplace/my/subscriptions/{id:[0-9]+}', 'marketplace.my.subscriptions.cancel', C\CancelMySubscriptionController::class)
        ->post('/marketplace/my/subscriptions/{id:[0-9]+}/reactivate', 'marketplace.my.subscriptions.reactivate', C\ReactivateMySubscriptionController::class)

        ->post('/marketplace/licenses/{scope}/{id:[0-9]+}/regenerate', 'marketplace.licenses.regenerate', C\RegenerateLicenseController::class)

        ->post('/marketplace/my/orders/{id:[0-9]+}/refund-request', 'marketplace.my.refund_requests.create', C\CreateRefundRequestController::class)
        ->post('/marketplace/products/{id:[0-9]+}/report', 'marketplace.products.report', C\CreateProductReportController::class)
        ->get('/marketplace/my/refund-requests', 'marketplace.my.refund_requests.index', C\ListMyRefundRequestsController::class)

        ->get('/marketplace/invites/{token}',         'marketplace.invites.show',  C\ShowProductInviteController::class)
        ->post('/marketplace/invites/{token}/claim',  'marketplace.invites.claim', C\ClaimProductInviteController::class)

        ->get('/marketplace/products/{id:[0-9]+}/versions-public', 'marketplace.products.versions_public', C\ListProductVersionsController::class)
        ->get('/marketplace/products/{id:[0-9]+}/readme', 'marketplace.products.readme', C\ShowProductReadmeController::class)
        ->get('/marketplace/products/{id:[0-9]+}/readme-image', 'marketplace.products.readme_image', C\DownloadReadmeImageController::class)
        ->get('/marketplace/products/{id:[0-9]+}/reviews', 'marketplace.reviews.index', C\ListReviewsController::class)
        ->post('/marketplace/products/{id:[0-9]+}/reviews', 'marketplace.reviews.create', C\CreateReviewController::class)
        ->delete('/marketplace/reviews/{id:[0-9]+}', 'marketplace.reviews.delete', C\DeleteReviewController::class)

        ->get('/marketplace/admin/stats', 'marketplace.admin.stats', A\DashboardStatsController::class)
        ->get('/marketplace/admin/activity', 'marketplace.admin.activity', A\ActivityFeedController::class)

        ->get('/marketplace/admin/plans', 'marketplace.admin.plans.index', A\ListPlansAdminController::class)
        ->get('/marketplace/admin/products', 'marketplace.admin.products.index', A\ListProductsAdminController::class)
        ->get('/marketplace/admin/products/{id:[0-9]+}', 'marketplace.admin.products.show', A\ShowProductAdminController::class)
        ->post('/marketplace/admin/products', 'marketplace.admin.products.create', A\CreateProductController::class)
        ->patch('/marketplace/admin/products/{id:[0-9]+}', 'marketplace.admin.products.update', A\UpdateProductController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}', 'marketplace.admin.products.delete', A\DeleteProductController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/image', 'marketplace.admin.products.image', A\UploadProductImageController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/screenshots', 'marketplace.admin.products.screenshots.add', A\ProductScreenshotsController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}/screenshots', 'marketplace.admin.products.screenshots.remove', A\ProductScreenshotsController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/file', 'marketplace.admin.products.file', A\UploadDigitalFileController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}/file', 'marketplace.admin.products.file.delete', A\DeleteDigitalFileController::class)
        ->get('/marketplace/admin/products/{id:[0-9]+}/assets', 'marketplace.admin.products.assets.index', A\ListAssetsController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/assets', 'marketplace.admin.products.assets.upload', A\UploadAssetController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}/assets/{asset:[0-9]+}', 'marketplace.admin.products.assets.delete', A\DeleteAssetController::class)
        ->get('/marketplace/admin/github/authorize', 'marketplace.admin.github.authorize', A\GithubAuthorizeController::class)
        ->get('/marketplace/admin/github/status', 'marketplace.admin.github.status', A\GithubStatusController::class)
        ->get('/marketplace/admin/github/repos', 'marketplace.admin.github.repos', A\GithubReposController::class)
        ->post('/marketplace/admin/github/disconnect', 'marketplace.admin.github.disconnect', A\GithubDisconnectController::class)
        ->post('/marketplace/admin/github/webhook-secret', 'marketplace.admin.github.webhook_secret', A\RotateGithubWebhookSecretController::class)
        ->get('/marketplace/github/callback', 'marketplace.github.callback', C\GithubCallbackController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/github/import', 'marketplace.admin.products.github.import', A\ImportGithubReleasesController::class)
        ->get('/marketplace/admin/products/{id:[0-9]+}/webhook', 'marketplace.admin.products.webhook.show', A\ShowProductWebhookController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/webhook/rotate', 'marketplace.admin.products.webhook.rotate', A\RotateProductWebhookController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/webhook/install', 'marketplace.admin.products.webhook.install', A\InstallProductWebhookController::class)
        ->get('/marketplace/admin/products/{id:[0-9]+}/versions', 'marketplace.admin.versions.index', A\ListVersionsController::class)
        ->patch('/marketplace/admin/products/{product:[0-9]+}/versions/{version}', 'marketplace.admin.versions.update', A\UpdateVersionController::class)
        ->delete('/marketplace/admin/products/{product:[0-9]+}/versions/{version}', 'marketplace.admin.versions.delete', A\DeleteVersionController::class)
        ->get('/marketplace/admin/products/{product:[0-9]+}/versions/{version}/download', 'marketplace.admin.versions.download', A\DownloadVersionController::class)

        ->get('/marketplace/admin/courses', 'marketplace.admin.courses.index', A\ListCoursesController::class)
        ->get('/marketplace/admin/courses/{id:[0-9]+}', 'marketplace.admin.courses.show', A\ShowCourseAdminController::class)
        ->post('/marketplace/admin/courses', 'marketplace.admin.courses.create', A\SaveCourseController::class)
        ->patch('/marketplace/admin/courses/{id:[0-9]+}', 'marketplace.admin.courses.update', A\SaveCourseController::class)
        ->delete('/marketplace/admin/courses/{id:[0-9]+}', 'marketplace.admin.courses.delete', A\DeleteCourseController::class)
        ->post('/marketplace/admin/courses/{id:[0-9]+}/product', 'marketplace.admin.courses.product.create', A\CreateCourseProductController::class)
        ->post('/marketplace/admin/courses/{id:[0-9]+}/lessons', 'marketplace.admin.courses.lessons.create', A\SaveLessonController::class)
        ->patch('/marketplace/admin/courses/{id:[0-9]+}/lessons/{lid:[0-9]+}', 'marketplace.admin.courses.lessons.update', A\SaveLessonController::class)
        ->delete('/marketplace/admin/courses/{id:[0-9]+}/lessons/{lid:[0-9]+}', 'marketplace.admin.courses.lessons.delete', A\DeleteLessonController::class)
        ->post('/marketplace/admin/courses/{id:[0-9]+}/lessons/{lid:[0-9]+}/video', 'marketplace.admin.courses.lessons.video', A\UploadLessonVideoController::class)
        ->delete('/marketplace/admin/courses/{id:[0-9]+}/lessons/{lid:[0-9]+}/video', 'marketplace.admin.courses.lessons.video.delete', A\DeleteLessonVideoController::class)

        ->get('/marketplace/admin/books', 'marketplace.admin.books.index', A\ListBooksController::class)
        ->post('/marketplace/admin/books', 'marketplace.admin.books.create', A\SaveBookController::class)
        ->patch('/marketplace/admin/books/{id:[0-9]+}', 'marketplace.admin.books.update', A\SaveBookController::class)
        ->delete('/marketplace/admin/books/{id:[0-9]+}', 'marketplace.admin.books.delete', A\DeleteBookController::class)
        ->post('/marketplace/admin/books/{id:[0-9]+}/product', 'marketplace.admin.books.product.create', A\CreateBookProductController::class)

        ->get('/marketplace/admin/categories', 'marketplace.admin.categories.index', A\ListCategoriesAdminController::class)
        ->get('/marketplace/admin/categories/{id:[0-9]+}', 'marketplace.admin.categories.show', A\ShowCategoryAdminController::class)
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

        ->get('/marketplace/admin/products/{id:[0-9]+}/invites',                'marketplace.admin.products.invites.index',   A\ListProductInvitesController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/invites',               'marketplace.admin.products.invites.create',  A\CreateProductInviteController::class)
        ->delete('/marketplace/admin/products/{id:[0-9]+}/invites/{iid:[0-9]+}', 'marketplace.admin.products.invites.revoke', A\RevokeProductInviteController::class)
        ->post('/marketplace/admin/products/{id:[0-9]+}/grants',                'marketplace.admin.products.grants.create',   A\CreateProductGrantController::class)

        ->get('/marketplace/admin/packages', 'marketplace.admin.packages.index', A\ListPackagesAdminController::class)

        ->get('/marketplace/admin/licenses', 'marketplace.admin.licenses.index', A\ListLicensesController::class)
        ->post('/marketplace/admin/licenses', 'marketplace.admin.licenses.create', A\CreateLicenseController::class)
        ->post('/marketplace/admin/licenses/check-now', 'marketplace.admin.licenses.check_now', A\CheckNowLicensesController::class)
        ->get('/marketplace/admin/signing-key', 'marketplace.admin.signing_key.status', A\SigningKeyStatusController::class)
        ->post('/marketplace/admin/signing-key', 'marketplace.admin.signing_key.generate', A\GenerateSigningKeyController::class)
        ->post('/marketplace/admin/stripe/resync', 'marketplace.admin.stripe.resync', A\ResyncStripeController::class)
        ->get('/marketplace/admin/licenses/{scope}/{id:[0-9]+}', 'marketplace.admin.licenses.show_by_scope', A\ShowLicenseByScopeController::class)
        ->patch('/marketplace/admin/licenses/{scope}/{id:[0-9]+}', 'marketplace.admin.licenses.update', A\RevokeLicenseController::class)

        ->get('/marketplace/admin/refund-requests', 'marketplace.admin.refund_requests.index', A\ListRefundRequestsController::class)
        ->patch('/marketplace/admin/refund-requests/{id:[0-9]+}', 'marketplace.admin.refund_requests.decide', A\DecideRefundRequestController::class)

        ->patch('/marketplace/admin/products/batch-stock', 'marketplace.admin.products.batch_stock', A\BatchUpdateStockController::class)

        ->get('/marketplace/admin/collections', 'marketplace.admin.collections.index', A\ListCollectionsAdminController::class)
        ->post('/marketplace/admin/collections', 'marketplace.admin.collections.create', A\SaveCollectionController::class)
        ->patch('/marketplace/admin/collections/{id:[0-9]+}', 'marketplace.admin.collections.update', A\SaveCollectionController::class)
        ->delete('/marketplace/admin/collections/{id:[0-9]+}', 'marketplace.admin.collections.delete', A\DeleteCollectionController::class)

        ->get('/marketplace/admin/product-reports', 'marketplace.admin.product_reports.index', A\ListProductReportsController::class)
        ->patch('/marketplace/admin/product-reports/{id:[0-9]+}', 'marketplace.admin.product_reports.decide', A\ResolveProductReportController::class)

        ->get('/marketplace/admin/customers', 'marketplace.admin.customers.index', A\ListCustomersController::class)
        ->get('/marketplace/admin/customers/{id:[0-9]+}/notifications', 'marketplace.admin.customers.notifications', A\ListUserNotificationsController::class)

        ->get('/marketplace/admin/sellers', 'marketplace.admin.sellers.index', A\ListSellersController::class)
        ->patch('/marketplace/admin/sellers/{id:[0-9]+}', 'marketplace.admin.sellers.update', A\UpdateSellerController::class)
        ->get('/marketplace/admin/seller-reviews', 'marketplace.admin.seller_reviews.index', A\ListSellerReviewsController::class)
        ->patch('/marketplace/admin/seller-reviews/{id:[0-9]+}', 'marketplace.admin.seller_reviews.update', A\UpdateSellerReviewController::class)
        ->delete('/marketplace/admin/seller-reviews/{id:[0-9]+}', 'marketplace.admin.seller_reviews.delete', A\DeleteSellerReviewController::class)
        ->get('/marketplace/admin/payouts', 'marketplace.admin.payouts.index', A\ListPayoutsController::class)
        ->post('/marketplace/admin/payouts/{id:[0-9]+}/retry', 'marketplace.admin.payouts.retry', A\RetryPayoutController::class)

        ->get('/marketplace/admin/coupons',                          'marketplace.admin.coupons.index',  A\ListCouponsController::class)
        ->post('/marketplace/admin/coupons',                         'marketplace.admin.coupons.create', A\CreateCouponController::class)
        ->patch('/marketplace/admin/coupons/{id:[0-9]+}',            'marketplace.admin.coupons.update', A\UpdateCouponController::class)
        ->delete('/marketplace/admin/coupons/{id:[0-9]+}',           'marketplace.admin.coupons.delete', A\DeleteCouponController::class)

        ->get('/marketplace/admin/gift-cards',                       'marketplace.admin.giftcards.index',  A\ListGiftCardsController::class)
        ->post('/marketplace/admin/gift-cards',                      'marketplace.admin.giftcards.issue',  A\IssueGiftCardController::class)
        ->delete('/marketplace/admin/gift-cards/{id:[0-9]+}',        'marketplace.admin.giftcards.void',   A\VoidGiftCardController::class)

        ->get('/marketplace/admin/bundles',                          'marketplace.admin.bundles.index',  A\ListBundlesController::class)
        ->get('/marketplace/admin/bundles/{id:[0-9]+}',              'marketplace.admin.bundles.show',   A\ShowBundleAdminController::class)
        ->post('/marketplace/admin/bundles',                         'marketplace.admin.bundles.create', A\CreateBundleController::class)
        ->patch('/marketplace/admin/bundles/{id:[0-9]+}',            'marketplace.admin.bundles.update', A\UpdateBundleController::class)
        ->delete('/marketplace/admin/bundles/{id:[0-9]+}',           'marketplace.admin.bundles.delete', A\DeleteBundleController::class)
        ->post('/marketplace/admin/bundles/{id:[0-9]+}/image',       'marketplace.admin.bundles.image',  A\UploadBundleImageController::class)

        ->get('/marketplace/admin/activation-fields',                'marketplace.admin.activation-fields.index',  A\GetActivationFieldsController::class)
        ->post('/marketplace/admin/activation-fields',               'marketplace.admin.activation-fields.save',   A\SaveActivationFieldsController::class)
        ->post('/marketplace/admin/activation-field-image',          'marketplace.admin.activation-field-image.upload', A\UploadActivationFieldImageController::class)

        ->get('/marketplace/admin/order-activation',                 'marketplace.admin.order-activation.show',    A\GetOrderActivationController::class)
        ->post('/marketplace/admin/order-activation',                'marketplace.admin.order-activation.save',    A\SaveOrderActivationController::class)
        ->get('/marketplace/admin/manual-activations',               'marketplace.admin.manual-activations.index', A\ListManualActivationsController::class)

        ->get('/marketplace/admin/licenses/by-key/{key}',                       'marketplace.admin.licenses.show',            A\ShowLicenseController::class)
        ->post('/marketplace/admin/licenses/by-key/{key}/domains',              'marketplace.admin.licenses.domains.add',     A\AddLicenseDomainController::class)
        ->delete('/marketplace/admin/licenses/by-key/{key}/domains/{id:[0-9]+}', 'marketplace.admin.licenses.domains.remove', A\RemoveLicenseDomainController::class)
        ->patch('/marketplace/admin/licenses/by-key/{key}/domains/{id:[0-9]+}', 'marketplace.admin.licenses.domains.toggle',  A\ToggleLicenseDomainController::class)

        ->post('/marketplace/admin/activation-image',                'marketplace.admin.activation-image.upload',  A\UploadActivationImageController::class),

    (new Extend\Routes('forum'))
        ->get('/marketplace-sitemap.xml', 'marketplace.sitemap', C\SitemapController::class),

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
        ->default('marketplace.stripe_secret_key_alt',     '')
        ->default('marketplace.stripe_webhook_secret',     '')
        ->default('marketplace.stripe_connect_client_id',  '')
        ->default('marketplace.stripe_fee_passthrough',    '0')
        ->default('marketplace.stripe_fee_percent',        '3.99')
        ->default('marketplace.stripe_fee_fixed',          '0.40')
        ->default('marketplace.email_renewal_enabled',        '1')
        ->default('marketplace.email_expired_enabled',        '1')
        ->default('marketplace.email_welcome_enabled',        '0')
        ->default('marketplace.email_activation_enabled',     '1')
        ->default('marketplace.embed_enabled',                '1')
        ->default('marketplace.license_max_domains',          '3')
        ->default('marketplace.license_suspicious_window_h',  '24')
        ->default('marketplace.license_payload_ttl',          '3600')
        ->default('marketplace.allow_self_regenerate',        '1')
        ->default('marketplace.refund_requests_enabled',      '1')
        ->default('marketplace.refund_request_window_days',   '14')
        ->default('marketplace.payout_escrow_enabled',        '1')
        ->default('marketplace.email_renewal_days_before',    '3')
        ->default('marketplace.allow_reviews',             '1')
        ->default('marketplace.require_purchase_to_review','1')
        ->default('marketplace.physical_enabled',          '1')
        ->default('marketplace.digital_enabled',           '1')
        ->default('marketplace.pool_enabled',              '1')
        ->default('marketplace.composer_enabled',          '1')
        ->default('marketplace.course_enabled',            '1')
        ->default('marketplace.book_enabled',              '1')
        ->default('marketplace.plans_enabled',             '1')
        ->default('marketplace.sellers_enabled',           '0')
        ->default('marketplace.nav_disabled',              '')
        ->default('marketplace.commission_percent',        '10.00')
        ->default('marketplace.ticket_link_ttl',           '360')
        ->default('marketplace.auto_create_user',          '0')
        ->default('marketplace.shop_path',                 '/shop')
        ->default('marketplace.fx_usd',                    '0.20')
        ->default('marketplace.telemetry_retain_days',     '90')
        ->default('marketplace.stripe_events_retain_days', '90')
        ->default('marketplace.trust_forwarded_for',       '0')
        ->default('marketplace.timezone',                  'America/Sao_Paulo')
        ->default('marketplace.github_token',              '')
        ->default('marketplace.github_release_sync_enabled', '1')
        ->default('marketplace.github_webhook_secret',       '')
        ->default('marketplace.notify_version_updates',      '1')
        ->default('marketplace.notify_version_window_hours', '48')
        ->default('marketplace.abandoned_cart_enabled',      '0')
        ->default('marketplace.abandoned_cart_hours',        '24')
        ->default('marketplace.reports_enabled',             '1')
        ->default('marketplace.bump_enabled',                '1')
        ->default('marketplace.bump_cooldown_hours',         '24')
        ->default('marketplace.bump_cooldown_hours_premium', '6')
        ->default('marketplace.bump_premium_group_id',       '')
        ->default('marketplace.giftcards_enabled',           '1')
        ->default('marketplace.collections_enabled',         '1')
        ->default('marketplace.giftcard_allow_custom',       '1')
        ->default('marketplace.giftcard_min',                '10')
        ->default('marketplace.giftcard_max',                '1000')
        ->default('marketplace.giftcard_presets',            '25,50,100,200')
        ->default('marketplace.giftcard_page_title',         '')
        ->default('marketplace.giftcard_page_desc',          '')
        ->default('marketplace.github_oauth_client_id',     '')
        ->default('marketplace.github_oauth_client_secret', '')
        ->default('marketplace.github_connected_login',     '')
        ->serializeToForum('marketplace_store_name',             'marketplace.store_name')
        ->serializeToForum('marketplace_shop_path',              'marketplace.shop_path')
        ->serializeToForum('marketplace_physical_enabled',       'marketplace.physical_enabled', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_digital_enabled',        'marketplace.digital_enabled',  fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_pool_enabled',           'marketplace.pool_enabled',     fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_composer_enabled',       'marketplace.composer_enabled', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_github_connected',       'marketplace.github_connected_login', fn ($v) => (string) $v !== '')
        ->serializeToForum('marketplace_github_oauth_configured', 'marketplace.github_oauth_client_id', fn ($v) => (string) $v !== '')
        ->serializeToForum('marketplace_course_enabled',         'marketplace.course_enabled',   fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_book_enabled',           'marketplace.book_enabled',     fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_plans_enabled',          'marketplace.plans_enabled',    fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_sellers_enabled',        'marketplace.sellers_enabled',  fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_nav_disabled',           'marketplace.nav_disabled',     fn ($v) => array_values(array_filter(array_map('trim', explode(',', (string) $v)))))
        ->serializeToForum('marketplace_embed_enabled',          'marketplace.embed_enabled',    fn ($v) => (bool) $v)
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
        ->serializeToForum('marketplace_fx_usd',                 'marketplace.fx_usd',             fn ($v) => (float) $v)
        ->serializeToForum('marketplace_giftcards_enabled',      'marketplace.giftcards_enabled',  fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_collections_enabled',    'marketplace.collections_enabled', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_giftcard_allow_custom',  'marketplace.giftcard_allow_custom', fn ($v) => (bool) $v)
        ->serializeToForum('marketplace_giftcard_min',           'marketplace.giftcard_min',       fn ($v) => (float) $v)
        ->serializeToForum('marketplace_giftcard_max',           'marketplace.giftcard_max',       fn ($v) => (float) $v)
        ->serializeToForum('marketplace_giftcard_presets',       'marketplace.giftcard_presets',   fn ($v) => array_values(array_filter(array_map(fn ($x) => (float) trim($x), explode(',', (string) $v)), fn ($x) => $x > 0)))
        ->serializeToForum('marketplace_giftcard_page_title',    'marketplace.giftcard_page_title')
        ->serializeToForum('marketplace_giftcard_page_desc',     'marketplace.giftcard_page_desc'),

    /*
     * Expõe ao próprio usuário (self-only, sem N+1 em listagens) o status da
     * loja e se ele pode vender — consumido pela página de Conta para o pill
     * "Minha Loja" espelhar o botão de verificação. Para outros usuários os
     * campos não aparecem (visible self-only) e o get retorna sem consultar.
     */
    (new Extend\ApiResource(\Flarum\Api\Resource\UserResource::class))
        ->fields(Api\UserResourceFields::class),

    /*
     * Superfície JSON:API (Flarum 2.x AbstractResource) das entidades públicas
     * de maior tráfego: catálogo, categorias, planos e pedidos do próprio
     * comprador. Extensões de terceiros estendem via
     * `(new Extend\ApiResource(ProductResource::class))->fields(...)/->endpoint(...)`,
     * com sparse fieldsets, include e sort negociados pelo core. Os
     * controllers JsonResponse legados em /api/marketplace/* continuam servindo
     * o frontend (contrato do PreloadPageData) e os endpoints internos/admin.
     */
    (new Extend\ApiResource(Api\Resource\ProductResource::class)),
    (new Extend\ApiResource(Api\Resource\CategoryResource::class)),
    (new Extend\ApiResource(Api\Resource\PlanResource::class)),
    (new Extend\ApiResource(Api\Resource\OrderResource::class)),
    (new Extend\ApiResource(Api\Resource\OrderItemResource::class)),

    (function () use ($debugMode) {
        $console = (new Extend\Console())
            ->command(Console\SyncLicensesCommand::class)
            ->command(Console\SendRemindersCommand::class)
            ->command(Console\PlanExpiryReminderCommand::class)
            ->command(Console\CleanupZipsCommand::class)
            ->command(Console\RepairIntegrityCommand::class)
            ->command(Console\PurgeTelemetryCommand::class)
            ->command(Console\PurgeStripeEventsCommand::class)
            ->command(Console\SyncGithubReleasesCommand::class)
            ->command(Console\EncryptCourseVideosCommand::class)
            ->command(Console\ReleaseStaleCouponReservationsCommand::class)
            ->command(Console\ReleaseHeldPayoutsCommand::class)
            ->command(Console\NotifyAbandonedCartsCommand::class)
            ->command(Console\ExpireSalesCommand::class)
            ->command(Console\RefreshTrendingScoresCommand::class)
            ->command(Console\ImageVariantsCommand::class);

        if ($debugMode) {
            $console = $console
                ->command(Console\DebugPackagesCommand::class)
                ->command(Console\DebugShopPathCommand::class);
        }

        return $console;
    })()
        ->schedule(Console\PurgeTelemetryCommand::class, function ($event) {
            $event->dailyAt('04:00')->withoutOverlapping();
        })
        ->schedule(Console\PurgeStripeEventsCommand::class, function ($event) {
            $event->dailyAt('04:30')->withoutOverlapping();
        })
        ->schedule(Console\SyncLicensesCommand::class, function ($event) {
            $event->hourly()->withoutOverlapping();
        })
        ->schedule(Console\SendRemindersCommand::class, function ($event) {
            $event->dailyAt('09:00')->withoutOverlapping();
        })
        ->schedule(Console\PlanExpiryReminderCommand::class, function ($event) {
            $event->dailyAt('09:30')->withoutOverlapping();
        })
        ->schedule(Console\NotifyAbandonedCartsCommand::class, function ($event) {
            $event->hourly()->withoutOverlapping();
        })
        ->schedule(Console\CleanupZipsCommand::class, function ($event) {
            $event->dailyAt('03:00')->withoutOverlapping();
        })
        ->schedule(Console\SyncGithubReleasesCommand::class, function ($event) {
            $event->hourly()->withoutOverlapping();
        })
        ->schedule(Console\ReleaseStaleCouponReservationsCommand::class, function ($event) {
            $event->hourly()->withoutOverlapping();
        })
        ->schedule(Console\ReleaseHeldPayoutsCommand::class, function ($event) {
            $event->hourly()->withoutOverlapping();
        })
        ->schedule(Console\ExpireSalesCommand::class, function ($event) {
            $event->everyFifteenMinutes()->withoutOverlapping();
        })
        ->schedule(Console\RefreshTrendingScoresCommand::class, function ($event) {
            $event->everyFifteenMinutes()->withoutOverlapping();
        }),
]);
