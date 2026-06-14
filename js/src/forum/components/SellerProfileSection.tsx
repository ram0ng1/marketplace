import app from 'flarum/forum/app';
import Component from 'flarum/common/Component';
import Button from 'flarum/common/components/Button';
import humanTime from 'flarum/common/helpers/humanTime';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';
import MpSkeleton from './MpSkeleton';
import VerifiedBadge from '../../common/verified/VerifiedBadge';
import StoreVerifiedBadge from './StoreVerifiedBadge';

declare const m: any;

type Review = {
  id: number;
  rating: number;
  body: string | null;
  product_id?: number | null;
  product_name?: string | null;
  seller_reply: string | null;
  author: { username: string; display_name: string } | null;
  created_at: string | null;
};

type StoreData = {
  store: {
    id: number;
    store_name: string;
    bio: string | null;
    logo: string | null;
    rating_avg: number;
    rating_count: number;
    verified?: boolean;
    member_since?: number | null;
    sales_count?: number;
  };
  products: Array<{
    id: number;
    name: string;
    slug: string;
    image: string | null;
    price: number;
    type: string;
    sales?: number;
    rating?: number | null;
  }>;
  reviews: Review[];
  can_review: boolean;
  my_review: Review | null;
  my_purchases?: Array<{ id: number; name: string }>;
};

/**
 * Seção "Vendedor" embutida no perfil do usuário (substitui a página /loja/{slug}):
 * nota média, vitrine de produtos e as avaliações aprovadas. Quem comprou do
 * vendedor pode avaliar (uma vez, sujeito à aprovação do admin). Não renderiza
 * nada se o usuário não for um vendedor ativo.
 */
export default class SellerProfileSection extends Component {
  loading = false;
  notSeller = false;
  data: StoreData | null = null;
  fetchedFor = 0;
  draftRating = 5;
  draftBody = '';
  draftProduct: number | null = null;
  sending = false;
  brokenImages = new Set<number>();

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.seller_profile.' + k, vars);
  }

  /** Carrega os dados do vendedor uma vez por usuário (o perfil carrega o user async). */
  ensureLoaded(userId: number) {
    if (!userId || this.fetchedFor === userId) return;
    this.fetchedFor = userId;
    this.loading = true;
    this.notSeller = false;
    this.data = null;
    api('GET', '/marketplace/sellers/by-user/' + userId)
      .then((r: any) => {
        this.data = r.data;
        if (this.data?.my_review) {
          this.draftRating = this.data.my_review.rating;
          this.draftBody = this.data.my_review.body ?? '';
        }
      })
      .catch((e: any) => {
        if (e?.status === 404) this.notSeller = true;
      })
      .then(() => {
        this.loading = false;
        m.redraw();
      });
  }

  async submitReview() {
    if (!this.data) return;
    this.sending = true;
    m.redraw();
    try {
      await api('POST', `/marketplace/sellers/${this.data.store.id}/reviews`, {
        rating: this.draftRating,
        body: this.draftBody,
        product_id: this.draftProduct,
      });
      app.alerts.show({ type: 'success' }, this.t('sent'));
      this.draftProduct = null;
      this.fetchedFor = 0;
      this.ensureLoaded(Number((this.attrs as any).user?.id()));
    } catch (e: any) {
      const code = e?.response?.error === 'purchase_required' ? 'purchase_required' : 'review_failed';
      app.alerts.show({ type: 'error' }, this.t(code));
    } finally {
      this.sending = false;
      m.redraw();
    }
  }

  async deleteReview() {
    if (!this.data?.my_review) return;
    if (!confirm(this.t('confirm_delete') as unknown as string)) return;
    const reviewId = this.data.my_review.id;
    this.sending = true;
    m.redraw();
    try {
      await api('DELETE', `/marketplace/seller-reviews/${reviewId}`);
      app.alerts.show({ type: 'success' }, this.t('deleted'));
      this.draftRating = 5;
      this.draftBody = '';
      this.draftProduct = null;
      this.fetchedFor = 0;
      this.ensureLoaded(Number((this.attrs as any).user?.id()));
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('review_failed'));
    } finally {
      this.sending = false;
      m.redraw();
    }
  }

  stars(rating: number) {
    return (
      <span className="MpSellerProfile-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={'fas fa-star' + (n <= rating ? ' is-on' : '')} />
        ))}
      </span>
    );
  }

  view() {
    const user = (this.attrs as any).user;
    if (!user || typeof user.id !== 'function') return null;
    this.ensureLoaded(Number(user.id()));

    // Carregando: mostra skeleton em vez de tela em branco.
    if (!this.data && this.loading && !this.notSeller) {
      return (
        <section className="MpSellerProfile">
          <MpSkeleton variant="detail" />
        </section>
      );
    }
    if (this.notSeller || !this.data) return null;
    const d = this.data;

    return (
      <section className="MpSellerProfile MpSellerProfile--editorial">
        <header className="MpSellerProfile-id">
          <span className="MpSellerProfile-avatar">
            {d.store.logo ? <img src={this.logoUrl(d.store.logo)} alt={d.store.store_name} /> : <i className="fas fa-store" />}
          </span>

          <h2 className="MpSellerProfile-name">
            {d.store.store_name}
            {d.store.verified && <StoreVerifiedBadge />}
            <VerifiedBadge user={user} className="MpSellerProfile-acctBadge" />
          </h2>

          <div className="MpSellerProfile-meta">
            {this.stars(Math.round(d.store.rating_avg))}
            <span className="MpSellerProfile-ratingNum">
              {d.store.rating_avg.toFixed(1)} · {d.store.rating_count} {this.t('reviews_label')}
              {d.store.member_since ? ` · ${this.t('member_since', { year: d.store.member_since })}` : ''}
            </span>
          </div>

          <div className="MpSellerProfile-statline">
            <span>
              <strong>{d.products.length}</strong> {this.t('stat_products')}
            </span>
            <span className="MpSellerProfile-statDot" />
            <span>
              <strong>{d.store.sales_count ?? 0}</strong> {this.t('stat_sales')}
            </span>
            <span className="MpSellerProfile-statDot" />
            <span>
              <strong>{d.store.rating_avg.toFixed(1)}</strong> {this.t('stat_rating')}
            </span>
          </div>

          {d.store.bio && <p className="MpSellerProfile-bio">{d.store.bio}</p>}
        </header>

        {d.products.length > 0 && (
          <div className="MpSellerProfile-block">
            <div className="MpSellerProfile-blockHead">
              <h4 className="MpSellerProfile-subtitle">{this.t('products_title')}</h4>
              <span className="MpSellerProfile-count">{d.products.length}</span>
            </div>
            <div className="MpSellerProfile-grid">{d.products.map((p) => this.renderProduct(p, p.id === this.featuredProductId()))}</div>
          </div>
        )}

        <div className="MpSellerProfile-block">
          <div className="MpSellerProfile-blockHead">
            <h4 className="MpSellerProfile-subtitle">{this.t('reviews_title')}</h4>
            {d.reviews.length > 0 && <span className="MpSellerProfile-count">{d.reviews.length}</span>}
          </div>
          {d.can_review && this.renderForm()}
          {d.reviews.length === 0 ? (
            <p className="MpSellerProfile-empty">{this.t('no_reviews')}</p>
          ) : (
            <div className="MpSellerProfile-reviews">{d.reviews.map((r) => this.renderReview(r))}</div>
          )}
        </div>
      </section>
    );
  }

  /** URL do logo: filename do upload vira /assets/marketplace/...; URL/data fica como está. */
  logoUrl(logo: string): string {
    return /^(https?:|data:|\/)/.test(logo) ? logo : '/assets/marketplace/' + logo;
  }

  /** Produto em destaque = o mais vendido (com ao menos 1 venda). */
  featuredProductId(): number {
    let id = 0;
    let best = 0;
    for (const p of this.data?.products ?? []) {
      const s = p.sales ?? 0;
      if (s > best) {
        best = s;
        id = p.id;
      }
    }
    return id;
  }

  renderProduct(p: NonNullable<StoreData['products']>[number], featured: boolean) {
    return (
      <a key={p.id} href={app.route('marketplace.product', { id: p.id })} config={m.route.link} className="MpSellerProfile-card">
        <div className="MpSellerProfile-cover">
          {featured && <span className="MpSellerProfile-coverTag">{this.t('featured')}</span>}
          {p.image && !this.brokenImages.has(p.id) ? (
            <img
              src={`/assets/marketplace/${p.image}`}
              alt={p.name}
              onerror={() => {
                this.brokenImages.add(p.id);
                m.redraw();
              }}
            />
          ) : (
            <i className="fas fa-box" />
          )}
        </div>
        <div className="MpSellerProfile-cardBody">
          <span className="MpSellerProfile-cardName">{p.name}</span>
          {(p.rating || (p.sales ?? 0) > 0) && (
            <span className="MpSellerProfile-cardMeta">
              {p.rating ? (
                <span className="MpSellerProfile-cardRate">
                  <i className="fas fa-star" /> {p.rating.toFixed(1)}
                </span>
              ) : null}
              {p.rating && (p.sales ?? 0) > 0 ? <span className="MpSellerProfile-dot" /> : null}
              {(p.sales ?? 0) > 0 ? <span>{this.t('sales_count', { count: p.sales })}</span> : null}
            </span>
          )}
          <strong className="MpSellerProfile-cardPrice">{p.price > 0 ? formatMoney(p.price) : this.t('free')}</strong>
        </div>
      </a>
    );
  }

  renderForm() {
    return (
      <div className="MpSellerProfile-form">
        <h5 className="MpSellerProfile-formTitle">{this.data?.my_review ? this.t('edit_review') : this.t('write_review')}</h5>
        <div className="MpSellerProfile-ratePick">
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} className={'fas fa-star' + (n <= this.draftRating ? ' is-on' : '')} onclick={() => (this.draftRating = n)} />
          ))}
        </div>
        {this.data?.my_purchases?.length ? (
          <label className="MpSellerProfile-formField">
            <span className="MpSellerProfile-formLabel">{this.t('review_product_label')}</span>
            <select
              className="FormControl"
              value={String(this.draftProduct ?? '')}
              onchange={(e: Event) => {
                const v = (e.target as HTMLSelectElement).value;
                this.draftProduct = v ? Number(v) : null;
              }}
            >
              {[
                <option key="__none" value="">
                  {this.t('review_product_none')}
                </option>,
                ...this.data.my_purchases.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                )),
              ]}
            </select>
          </label>
        ) : null}
        <textarea
          className="FormControl MpSellerProfile-textarea"
          rows={3}
          maxlength={2000}
          placeholder={this.t('review_placeholder') as unknown as string}
          value={this.draftBody}
          oninput={(e: InputEvent) => (this.draftBody = (e.target as HTMLTextAreaElement).value)}
        />
        <div className="MpSellerProfile-formActions">
          <Button className="Button Button--primary" loading={this.sending} onclick={() => this.submitReview()}>
            {this.t('submit')}
          </Button>
          {this.data?.my_review ? (
            <Button className="Button Button--danger MpSellerProfile-deleteBtn" disabled={this.sending} onclick={() => this.deleteReview()}>
              {this.t('delete_review')}
            </Button>
          ) : null}
        </div>
        <p className="MpSellerProfile-formHint">{this.t('moderation_hint')}</p>
      </div>
    );
  }

  renderReview(r: Review) {
    const name = r.author?.display_name || r.author?.username || '?';
    return (
      <div className="MpSellerProfile-review" key={r.id}>
        <span className="MpSellerProfile-reviewAvatar">{name.charAt(0).toUpperCase()}</span>
        <div className="MpSellerProfile-reviewMain">
          <div className="MpSellerProfile-reviewTop">
            <span className="MpSellerProfile-reviewName">{name}</span>
            {r.created_at && <span className="MpSellerProfile-reviewDate">{humanTime(new Date(r.created_at))}</span>}
            {this.stars(r.rating)}
          </div>
          {r.product_name && r.product_id ? (
            <a href={app.route('marketplace.product', { id: r.product_id })} config={m.route.link} className="MpSellerProfile-reviewProduct">
              {this.t('review_about_product', { product: r.product_name })}
            </a>
          ) : null}
          {r.body && <p className="MpSellerProfile-reviewText">{r.body}</p>}
          {r.seller_reply && (
            <div className="MpSellerProfile-reply">
              <span className="MpSellerProfile-replyLabel">{this.t('seller_reply_label')}</span>
              <p>{r.seller_reply}</p>
            </div>
          )}
        </div>
      </div>
    );
  }
}
