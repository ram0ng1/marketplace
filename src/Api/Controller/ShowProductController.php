<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Product\ProductOwnershipFlags;
use Ramon\Marketplace\Service\Product\ProductVisibilityResolver;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Service\RichTextRenderer;

class ShowProductController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
        protected ProductVisibilityResolver $visibility,
        protected ProductOwnershipFlags $flags,
        protected SettingsRepositoryInterface $settings,
        protected RichTextRenderer $rich,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $product = $this->locate($request->getQueryParams());
        if (! $product || ! $this->visibility->isTypeEnabled($product)) {
            throw new RouteNotFoundException();
        }

        // Multivendedor desligado: produto de vendedor não existe publicamente.
        if ($product->seller_id !== null && ! (bool) $this->settings->get('marketplace.sellers_enabled', '0')) {
            throw new RouteNotFoundException();
        }

        $actor = RequestUtil::getActor($request);
        if (! $this->ownership->canView($actor, $product)) {
            throw new RouteNotFoundException();
        }

        $product->increment('views');

        return new JsonResponse(['data' => $this->serialize($product, $this->flags->compute($actor, $product))]);
    }

    protected function locate(array $q): ?Product
    {
        $id     = (int) ($q['id']     ?? 0);
        $vendor = trim((string) ($q['vendor'] ?? ''));
        $name   = trim((string) ($q['name']   ?? ''));
        $slug   = trim((string) ($q['slug']   ?? ''));

        $query = Product::with(['category', 'digital', 'linkedCourse.lessons', 'seller.user', 'linkedBook'])
            // Média e total das notas como agregados no próprio SELECT: a página
            // não lista reviews aqui (vêm do ListReviewsController, limitadas).
            ->withAvg(['reviews as rating_avg' => fn ($r) => $r->where('approved', true)], 'rating')
            ->withCount(['reviews as approved_reviews_count' => fn ($r) => $r->where('approved', true)])
            ->where('active', true);

        if ($vendor !== '' && $name !== '') {
            return $query->where('package_name', $vendor . '/' . $name)->first();
        }
        if ($slug !== '') {
            return $query->where('slug', $slug)->first();
        }
        return $query->find($id);
    }

    /**
     * @param array<string,mixed> $flags
     * @return array<string,mixed>
     */
    protected function serialize(Product $product, array $flags): array
    {
        return [
            'id'            => $product->id,
            'name'          => $product->name,
            'slug'          => $product->slug,
            'package_name'  => $product->package_name,
            'price'         => (float) $product->price,
            'shipping_cost' => (float) $product->shipping_cost,
            'stock'         => $product->stock,
            'type'          => $product->type,
            'image'         => $product->image,
            'screenshots'   => is_array($product->screenshots) ? $product->screenshots : [],
            'description'   => $product->description,
            'features'      => $product->features,
            'category'      => $product->category ? [
                'id'   => $product->category->id,
                'name' => $product->category->name,
                'slug' => $product->category->slug,
                'type' => $product->category->type,
            ] : null,
            'rating'         => round($product->averageRating(), 2),
            'reviews_count'  => (int) $product->getAttribute('approved_reviews_count'),
            'is_open_source' => (bool) $product->is_open_source,
            'billing_cycle'  => $product->billing_cycle ?? 'one_time',
            'price_yearly'   => $product->hasDualBilling() ? (float) $product->price_yearly : null,
            'has_dual_billing' => $product->hasDualBilling(),
            'extended_price'   => $product->hasExtendedLicense() ? (float) $product->extended_price : null,
            'has_extended_license' => $product->hasExtendedLicense(),
            'on_sale'          => $product->isOnSale(),
            'sale_price'       => $product->isOnSale() ? (float) $product->sale_price : null,
            'visibility'     => $product->visibility,
            'unique_per_buyer' => (bool) $product->unique_per_buyer,
            'pool_available'   => $product->isUniquePerBuyer() ? $product->availableAssetsCount() : null,
            'has_download'   => (bool) $product->digital,
            'download_limit' => $product->digital?->download_limit ?? 0,
            'version'        => $product->digital?->version,
            'changelog'      => $product->digital?->changelog,
            'changelog_html' => $this->renderRich($product->digital?->changelog),
            'versions_total' => $product->isComposer()
                ? DigitalVersion::query()->where('product_id', $product->id)->count()
                : 0,
            'version_updated_at' => $product->digital?->version_updated_at?->toIso8601String(),
            'already_subscribed'       => $flags['already_subscribed'],
            'subscription_cancelling'  => $flags['subscription_cancelling'],
            'subscription_period_end'  => $flags['subscription_period_end'],
            'already_owned'            => $flags['already_owned'],
            'existing_order_id'        => $flags['existing_order_id'],
            'existing_subscription_id' => $flags['existing_subscription_id'],
            'course'                   => $this->serializeCourse($product),
            'has_readme'               => !empty($product->github_readme),
            'seller'                   => $product->seller && $product->seller->status === \Ramon\Marketplace\Seller::STATUS_ACTIVE ? [
                'store_name'   => $product->seller->store_name,
                'username'     => $product->seller->user?->username,
                'rating'       => round((float) $product->seller->rating_avg, 2),
                'rating_count' => (int) $product->seller->rating_count,
            ] : null,
            'is_book'                  => $product->book_id !== null,
            'book'                     => $product->linkedBook ? [
                'authors' => $product->linkedBook->authors,
                'format'  => $product->linkedBook->format,
            ] : null,
        ];
    }

    /**
     * Resumo do curso vinculado (quando houver) para a aba de conteúdo do
     * produto: título e a lista de aulas com flag de preview. O player e
     * o gating ficam na página do curso, que exige posse.
     *
     * @return array<string,mixed>|null
     */
    /**
     * Renderiza texto rico (markdown + bbcode) com o formatter do Flarum,
     * que é XSS-safe (s9e). Cai em texto escapado se o formatter falhar.
     */
    protected function renderRich(?string $text): ?string
    {
        return $this->rich->render($text);
    }

    protected function serializeCourse(Product $product): ?array
    {
        if (! (bool) $this->settings->get('marketplace.course_enabled', '1')) return null;

        $course = $product->linkedCourse;
        if (! $course) return null;

        $lessons = $course->lessons;

        return [
            'id'              => (int) $course->id,
            'title'           => $course->title,
            'overview'        => $course->overview,
            'overview_html'   => $this->renderRich($course->overview),
            'image'           => $course->image,
            'intro_video_url' => $course->intro_video_url,
            'lesson_count'    => (int) $course->lesson_count,
            'duration_seconds'=> (int) $lessons->sum('duration_seconds'),
            'lessons'         => $lessons->map(fn ($l) => [
                'id'         => (int) $l->id,
                'title'      => $l->title,
                'position'   => (int) $l->position,
                'is_preview' => (bool) $l->is_preview,
                'duration_seconds'  => (int) $l->duration_seconds,
                'preview_video_url' => $l->is_preview && $l->isEmbed() ? $l->video_url : null,
            ])->values()->all(),
        ];
    }
}
