import app from 'flarum/forum/app';
import Button from 'flarum/common/components/Button';
import MpSkeleton from './MpSkeleton';
import { api } from '../../common/utils/api';
import { composerRequire, copyCommand } from '../../common/utils/clipboard';
import { cartStore } from '../../common/utils/cartStore';
import { cartAddFeedback } from '../../common/utils/cartAddFeedback';
import { formatMoney } from '../../common/utils/currency';
import { mpImage } from '../../common/utils/mpImage';

interface Attrs {
  product: any;
  reviews: any[];
  reviewMeta: { average: number; total: number };
  loading: boolean;
  submitReview: (rating: number, comment: string) => Promise<void>;
}

/**
 * Página individual de produto estilo Flarum ExtensionManager.
 * Usada quando o marketplace está em modo "só digital".
 */
export default class DiscoverProductView {
  attrs!: Attrs;
  activeTab: 'overview' | 'reviews' | 'changelog' = 'overview';
  qty = 1;
  myRating = 5;
  myComment = '';
  submittingReview = false;

  oninit(vnode: { attrs: Attrs }) {
    this.attrs = vnode.attrs;
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  view(vnode: { attrs: Attrs }) {
    this.attrs = vnode.attrs;
    const p = this.attrs.product;
    if (this.attrs.loading || !p) {
      return (
        <div className="container">
          <MpSkeleton variant="detail" />
        </div>
      );
    }

    const isFree = !!p.is_open_source;
    const isRecurring = p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly';
    const outOfStock = p.type === 'physical' && p.stock <= 0;
    const tabs: Array<['overview' | 'reviews' | 'changelog', string]> = [
      ['overview', this.t('discover.tab_overview') as unknown as string],
      ['reviews', (this.t('discover.tab_reviews') as unknown as string) + ` (${this.attrs.reviewMeta?.total ?? 0})`],
    ];
    if (p.changelog) tabs.push(['changelog', this.t('discover.tab_changelog') as unknown as string]);

    return (
      <div className="container MarketplaceDiscoverProduct">
        <a href={app.route('marketplace.shop')} config={m.route.link} className="MarketplaceDiscoverProduct-back">
          <i className="fas fa-chevron-left" /> {this.t('discover.back_to_discover')}
        </a>

        <header className="MarketplaceDiscoverProduct-header">
          <div className="MarketplaceDiscoverProduct-headerLeft">
            <div className="ExtensionIcon" style={this.iconStyle(p)}>
              {p.image ? <img {...mpImage(p.image)} alt="" loading="lazy" /> : <i className={this.iconFor(p)} />}
            </div>
            <div className="MarketplaceDiscoverProduct-headerMeta">
              <div className="MarketplaceDiscoverProduct-package">
                {p.package_name ? <code>{p.package_name}</code> : null}
                {p.version && <span className="version">v{p.version}</span>}
              </div>
              <h1>{p.name}</h1>
              {p.category && (
                <div className="MarketplaceDiscoverProduct-category">
                  <i className="fas fa-tag" /> {p.category.name}
                </div>
              )}
              <div className="MarketplaceDiscoverProduct-headerBadges">
                {isFree && (
                  <span className="Badge Badge--flat Badge--square" title={this.t('discover.oss') as unknown as string}>
                    <i className="fas fa-code Badge-icon" />
                  </span>
                )}
                {isRecurring && (
                  <span
                    className="Badge Badge--flat Badge--square"
                    title={this.t('discover.subscription') as unknown as string}
                    style={{ background: '#3f88f6', color: '#fff' }}
                  >
                    <i className="fas fa-sync-alt Badge-icon" />
                  </span>
                )}
                {p.rating > 0 && (
                  <span className="MarketplaceDiscoverProduct-rating">
                    {this.renderStars(p.rating)}
                    <span>{Number(p.rating).toFixed(1)}</span>
                    {p.reviews_count ? <small>({p.reviews_count})</small> : null}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="MarketplaceDiscoverProduct-headerActions">
            <div className="MarketplaceDiscoverProduct-price">
              {isFree ? (
                <span className="free">{this.t('discover.free')}</span>
              ) : (
                <>
                  <strong>{formatMoney(p.price)}</strong>
                  {isRecurring && <small>/{p.billing_cycle === 'yearly' ? this.t('discover.per_year') : this.t('discover.per_month')}</small>}
                </>
              )}
            </div>
            <Button
              className="Button Button--primary MarketplaceDiscoverProduct-buyBtn"
              icon={isRecurring ? 'fas fa-sync-alt' : 'fas fa-cloud-arrow-down'}
              disabled={outOfStock}
              onclick={async (e: Event) => {
                const btn = e.currentTarget as HTMLElement;
                await cartStore.add(p.id, this.qty);
                cartAddFeedback.success(btn);
                app.alerts.show({ type: 'success' }, this.t('shop.added_to_cart'));
              }}
            >
              {isRecurring ? this.t('discover.subscribe_now') : this.t('discover.add_to_cart')}
            </Button>
            {composerRequire(p.package_name) && (
              <button
                type="button"
                className="Button MarketplaceDiscoverProduct-copyBtn"
                title={this.t('discover.copy_require') as unknown as string}
                onclick={() => this.copy(composerRequire(p.package_name)!)}
              >
                <i className="fas fa-terminal" />
                <code>{p.package_name}</code>
              </button>
            )}
          </div>
        </header>

        <div className="Tabs MarketplaceDiscoverProduct-tabs">
          <div className="Tabs-nav">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="Button Button--link"
                {...(this.activeTab === key ? { active: 'true' } : {})}
                onclick={() => {
                  this.activeTab = key;
                }}
              >
                <span className="Button-label">
                  <span className="Button-labelText">{label}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="Tabs-content">
            <hr className="Tabs-divider" />

            {this.activeTab === 'overview' && this.renderOverview(p)}
            {this.activeTab === 'changelog' && p.changelog && <pre className="MarketplaceDiscoverProduct-changelog">{p.changelog}</pre>}
            {this.activeTab === 'reviews' && this.renderReviews()}
          </div>
        </div>
      </div>
    );
  }

  renderOverview(p: any) {
    return (
      <div className="MarketplaceDiscoverProduct-overview">
        {p.description ? (
          <p className="MarketplaceDiscoverProduct-description">{p.description}</p>
        ) : (
          <p className="MarketplaceDiscoverProduct-description helpText">{this.t('discover.no_description')}</p>
        )}

        {p.features && (
          <section className="MarketplaceDiscoverProduct-section">
            <h3>
              <i className="fas fa-star" /> {this.t('product.features')}
            </h3>
            <pre>{p.features}</pre>
          </section>
        )}

        <aside className="MarketplaceDiscoverProduct-meta">
          {p.version && (
            <div>
              <dt>{this.t('product.version')}</dt>
              <dd>
                <code>{p.version}</code>
              </dd>
            </div>
          )}
          {p.version_updated_at && (
            <div>
              <dt>{this.t('product.version_updated_at')}</dt>
              <dd>{new Date(p.version_updated_at).toLocaleDateString()}</dd>
            </div>
          )}
          {p.package_name && (
            <div>
              <dt>{this.t('discover.package_label')}</dt>
              <dd>
                <code>{p.package_name}</code>
              </dd>
            </div>
          )}
          <div>
            <dt>{this.t('discover.billing')}</dt>
            <dd>
              {p.billing_cycle === 'monthly'
                ? this.t('shop.billing_monthly')
                : p.billing_cycle === 'yearly'
                  ? this.t('shop.billing_yearly')
                  : this.t('shop.billing_one_time')}
            </dd>
          </div>
        </aside>
      </div>
    );
  }

  renderReviews() {
    const reviews = this.attrs.reviews ?? [];
    return (
      <div className="MarketplaceDiscoverProduct-reviews">
        {app.session.user && this.renderReviewForm()}
        {reviews.length === 0 ? (
          <p className="helpText">{this.t('product.no_reviews')}</p>
        ) : (
          <ul>
            {reviews.map((r: any) => (
              <li key={r.id} className="MarketplaceReview">
                <div className="MarketplaceReview-avatar">
                  {r.avatar_url ? <img src={r.avatar_url} alt="" loading="lazy" /> : (r.user_name || '?').charAt(0).toUpperCase()}
                </div>
                <div className="MarketplaceReview-content">
                  <div className="MarketplaceReview-header">
                    <strong>{r.user_name}</strong>
                    {this.renderStars(r.rating)}
                    {r.created_at && <span className="MarketplaceReview-date">{new Date(r.created_at).toLocaleDateString()}</span>}
                  </div>
                  {r.comment && <p className="MarketplaceReview-body">{r.comment}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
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
            <i key={n} className={`fas fa-star ${this.myRating >= n ? 'active' : ''}`} onclick={() => (this.myRating = n)} />
          ))}
        </div>
        <textarea
          className="FormControl"
          rows="3"
          placeholder={this.t('product.comment_placeholder') as unknown as string}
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
      await this.attrs.submitReview(this.myRating, this.myComment);
      this.myComment = '';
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

  async copy(text: string) {
    // ClickFix: comando validado antes de encostar no clipboard.
    const ok = await copyCommand(text);
    app.alerts.show({ type: ok ? 'success' : 'error' }, ok ? this.t('discover.copied') : this.t('discover.copy_refused'));
  }

  iconStyle(p: any) {
    const palette = [
      ['#117187', '#ffffff'],
      ['#f28326', '#ffffff'],
      ['#e74c3c', '#ffffff'],
      ['#4ec46a', '#ffffff'],
      ['#6e41e2', '#ffffff'],
      ['#3f88f6', '#ffffff'],
    ];
    const [bg, fg] = palette[p.id % palette.length];
    return { 'background-color': bg, color: fg };
  }

  iconFor(p: any): string {
    const slug = p.category?.slug ?? '';
    if (slug.includes('theme')) return 'icon fas fa-palette';
    if (slug.includes('language')) return 'icon fas fa-language';
    if (p.type === 'digital') return 'icon fas fa-box-open';
    return 'icon fas fa-box';
  }
}
