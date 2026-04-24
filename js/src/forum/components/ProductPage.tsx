import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';
import { cartStore } from '../../common/utils/cartStore';
import DiscoverProductView from './DiscoverProductView';

type Review = {
  id: number;
  user_id: number;
  user_name: string;
  avatar_url: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
};

export default class ProductPage extends Page {
  product: any = null;
  reviews: Review[] = [];
  reviewMeta: { average: number; total: number } = { average: 0, total: 0 };
  loading = true;
  qty = 1;
  myRating = 5;
  myComment = '';
  submittingReview = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplaceProductPage';
    this.load();
  }

  async load() {
    this.loading = true;
    const id = m.route.param('id');
    try {
      const r = await api('GET', `/marketplace/products/${id}`);
      this.product = r.data;
      const rv = await api('GET', `/marketplace/products/${id}/reviews`);
      this.reviews = rv.data ?? [];
      this.reviewMeta = rv.meta ?? this.reviewMeta;
    } catch (e) {
      app.alerts.show({ type: 'error' }, app.translator.trans('ramon-marketplace.forum.product.load_error'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  view() {
    // Modo "só digital" → layout estilo Flarum ExtensionManager
    if (app.forum.attribute('marketplace_physical_enabled') === false) {
      return (
        <DiscoverProductView
          product={this.product}
          reviews={this.reviews}
          reviewMeta={this.reviewMeta}
          loading={this.loading}
          submitReview={async (rating: number, comment: string) => {
            this.myRating = rating;
            this.myComment = comment;
            await this.submitReview();
          }}
        />
      );
    }

    if (this.loading) return <div className="container"><LoadingIndicator /></div>;
    if (!this.product) return <div className="container"><p>Not found</p></div>;
    const p = this.product;
    const outOfStock = p.type === 'physical' && p.stock <= 0;
    const max = p.type === 'physical' ? p.stock : 999;

    return (
      <div className="container MarketplaceProduct">
        <div className="MarketplaceProduct-main">
          <div className="MarketplaceProduct-gallery">
            <div className="MarketplaceProduct-media">
              {p.image ? (
                <img src={`/assets/marketplace/${p.image}`} alt={p.name} />
              ) : (
                <div className="MarketplaceProduct-placeholder">
                  <i className={`fas ${p.type === 'digital' ? 'fa-cloud-download-alt' : 'fa-box'}`} />
                </div>
              )}
              <span className={`MarketplaceProduct-media-badge MarketplaceBadge MarketplaceBadge--${p.type}`}>
                <i className={`fas ${p.type === 'digital' ? 'fa-bolt' : 'fa-truck'}`} />
                {this.t('shop.' + p.type)}
              </span>
            </div>
          </div>

          <div className="MarketplaceProduct-info">
            <nav className="MarketplaceProduct-breadcrumb">
              <a href={app.route('marketplace.shop')} config={m.route.link}>
                {this.t('nav.shop')}
              </a>
              {p.category && (
                <>
                  <span className="sep"><i className="fas fa-chevron-right" /></span>
                  <a
                    href={app.route('marketplace.shop.category', { slug: p.category.slug })}
                    config={m.route.link}
                  >
                    {p.category.name}
                  </a>
                </>
              )}
            </nav>
            <h1 className="MarketplaceProduct-title">{p.name}</h1>
            {(p.reviews_count > 0 || p.rating > 0) && (
              <div className="MarketplaceProduct-rating">
                {this.renderStars(p.rating)}
                <span className="MarketplaceProduct-ratingCount">
                  <strong>{Number(p.rating).toFixed(1)}</strong>
                  ({p.reviews_count} {this.t('product.reviews')})
                </span>
              </div>
            )}

            <div className="MarketplaceProduct-priceBlock">
              {p.is_open_source ? (
                <span className="MarketplaceProduct-oss">
                  <i className="fas fa-code" /> {this.t('shop.open_source')}
                </span>
              ) : (
                <span className="MarketplaceProduct-price">
                  {formatMoney(p.price)}
                  {(p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly') && (
                    <small className="MarketplaceProduct-priceCycle">
                      /{p.billing_cycle === 'yearly' ? this.t('shop.per_year_short') : this.t('shop.per_month_short')}
                    </small>
                  )}
                </span>
              )}
              {p.type === 'physical' ? (
                <span className={`MarketplaceProduct-stock ${outOfStock ? 'MarketplaceProduct-stock--out' : ''}`}>
                  <i className={`fas ${outOfStock ? 'fa-times-circle' : 'fa-check-circle'}`} />
                  {outOfStock
                    ? this.t('shop.out_of_stock')
                    : this.t('product.in_stock', { count: p.stock })}
                </span>
              ) : (
                <span className="MarketplaceProduct-stock MarketplaceProduct-stock--digital">
                  <i className="fas fa-bolt" /> {this.t('product.instant_delivery')}
                </span>
              )}
              {(p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly') && (
                <div className="MarketplaceProduct-billing">
                  <i className="fas fa-sync-alt" />
                  <div>
                    <strong>{this.t('shop.billing_' + p.billing_cycle)}</strong>
                    <small>{this.t('product.billing_' + p.billing_cycle + '_hint')}</small>
                  </div>
                </div>
              )}
            </div>

            {p.description && <p className="MarketplaceProduct-description">{p.description}</p>}
            {p.features && (
              <div className="MarketplaceProduct-features">
                <h4><i className="fas fa-star" /> {this.t('product.features')}</h4>
                <pre>{p.features}</pre>
              </div>
            )}
            {p.version && (
              <div className="MarketplaceProduct-version">
                <div className="MarketplaceProduct-version-head">
                  <h4><i className="fas fa-code-branch" /> {this.t('product.version')} <code>{p.version}</code></h4>
                  {p.version_updated_at && (
                    <small>{this.t('product.version_updated_at')}: {new Date(p.version_updated_at).toLocaleDateString()}</small>
                  )}
                </div>
                {p.changelog && <pre className="MarketplaceProduct-changelog">{p.changelog}</pre>}
              </div>
            )}

            <div className="MarketplaceProduct-buy">
              <div className="MarketplaceProduct-qty">
                <button
                  type="button"
                  disabled={this.qty <= 1}
                  onclick={() => (this.qty = Math.max(1, this.qty - 1))}
                >
                  <i className="fas fa-minus" />
                </button>
                <input
                  type="number"
                  min="1"
                  max={max}
                  value={this.qty}
                  oninput={(e: InputEvent) => (this.qty = Math.max(1, Math.min(max, Number((e.target as HTMLInputElement).value) || 1)))}
                />
                <button
                  type="button"
                  disabled={this.qty >= max}
                  onclick={() => (this.qty = Math.min(max, this.qty + 1))}
                >
                  <i className="fas fa-plus" />
                </button>
              </div>
              <Button
                className="Button Button--primary MarketplaceProduct-buyBtn"
                icon="fas fa-cart-plus"
                disabled={outOfStock}
                onclick={async () => {
                  await cartStore.add(p.id, this.qty);
                  app.alerts.show({ type: 'success' }, this.t('shop.added_to_cart'));
                }}
              >
                {outOfStock ? this.t('shop.out_of_stock') : this.t('product.add_to_cart')}
              </Button>
            </div>
          </div>
        </div>

        <section className="MarketplaceProduct-reviews">
          <div className="MarketplaceProduct-reviews-header">
            <h2>
              {this.t('product.reviews_title')}
              <small>({this.reviewMeta.total})</small>
            </h2>
          </div>
          {app.session.user && this.renderReviewForm()}
          <ul className="MarketplaceReviews">
            {this.reviews.length === 0 && (
              <li className="MarketplaceReviews-empty">
                {this.t('product.no_reviews')}
              </li>
            )}
            {this.reviews.map((r) => (
              <li key={r.id} className="MarketplaceReview">
                <div className="MarketplaceReview-avatar">
                  {r.avatar_url ? <img src={r.avatar_url} alt="" /> : r.user_name.charAt(0).toUpperCase()}
                </div>
                <div className="MarketplaceReview-content">
                  <div className="MarketplaceReview-header">
                    <strong>{r.user_name}</strong>
                    {this.renderStars(r.rating)}
                    <span className="MarketplaceReview-date">{new Date(r.created_at).toLocaleDateString()}</span>
                  </div>
                  {r.comment && <p className="MarketplaceReview-body">{r.comment}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  renderReviewForm() {
    return (
      <form
        className="MarketplaceReviewForm"
        onsubmit={(e: Event) => {
          e.preventDefault();
          this.submitReview();
        }}
      >
        <h3>{this.t('product.write_review')}</h3>
        <label>{this.t('product.your_rating')}</label>
        <div className="MarketplaceReviewForm-stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <i
              key={n}
              className={`fas fa-star ${this.myRating >= n ? 'active' : ''}`}
              onclick={() => (this.myRating = n)}
            />
          ))}
        </div>
        <textarea
          className="FormControl"
          rows="3"
          placeholder={this.t('product.comment_placeholder') as string}
          value={this.myComment}
          oninput={(e: InputEvent) => (this.myComment = (e.target as HTMLTextAreaElement).value)}
        />
        <Button type="submit" className="Button Button--primary" loading={this.submittingReview}>
          {this.t('product.submit_review')}
        </Button>
      </form>
    );
  }

  async submitReview() {
    if (this.submittingReview) return;
    this.submittingReview = true;
    try {
      await api('POST', `/marketplace/products/${this.product.id}/reviews`, {
        rating: this.myRating,
        comment: this.myComment,
      });
      this.myComment = '';
      app.alerts.show({ type: 'success' }, this.t('product.review_saved'));
      await this.load();
    } catch (e: any) {
      const err = e?.response?.error;
      const key = err === 'purchase_required' ? 'purchase_required' : 'review_error';
      app.alerts.show({ type: 'error' }, this.t('product.' + key));
    } finally {
      this.submittingReview = false;
      m.redraw();
    }
  }

  renderStars(rating: number) {
    return (
      <span className="MarketplaceStars">
        {[1, 2, 3, 4, 5].map((n) => (
          <i className={`fas fa-star ${rating >= n - 0.25 ? 'active' : ''}`} key={n} />
        ))}
      </span>
    );
  }
}
