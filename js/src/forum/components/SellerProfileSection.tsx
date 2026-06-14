import app from 'flarum/forum/app';
import Component from 'flarum/common/Component';
import Button from 'flarum/common/components/Button';
import humanTime from 'flarum/common/helpers/humanTime';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';
import MpSkeleton from './MpSkeleton';

declare const m: any;

type Review = {
  id: number;
  rating: number;
  body: string | null;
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
  sending = false;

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
      });
      app.alerts.show({ type: 'success' }, this.t('sent'));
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

    const acct = this.accountTier();
    return (
      <section className="MpSellerProfile MpSellerProfile--editorial">
        <header className="MpSellerProfile-id">
          <span className="MpSellerProfile-avatar">
            {d.store.logo ? <img src={this.logoUrl(d.store.logo)} alt={d.store.store_name} /> : <i className="fas fa-store" />}
            {d.store.verified && (
              <span className="MpSellerProfile-storeBadge" title={this.t('verified_title') as unknown as string}>
                <i className="fas fa-certificate" />
              </span>
            )}
          </span>

          <h2 className="MpSellerProfile-name">
            {d.store.store_name}
            {acct && (
              <span className="MpSellerProfile-acctBadge" style={{ color: acct.color }} title={acct.label}>
                <i className="fas fa-circle-check" />
              </span>
            )}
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
              <strong>{d.store.rating_avg > 0 ? d.store.rating_avg.toFixed(1) : '—'}</strong> {this.t('stat_rating')}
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

  /**
   * Verificação de CONTA (extensão ramon/verified), lida do próprio user model
   * do perfil. Devolve cor/label do tier, ou null se não verificado/instalado.
   */
  accountTier(): { color: string; label: string } | null {
    const user = (this.attrs as any).user;
    if (!user || typeof user.attribute !== 'function' || !user.attribute('isVerified')) return null;
    const tierId = user.attribute('verifiedTier');
    let color = '#1d9bf0';
    let label = (this.t('account_verified') as unknown as string) || 'Conta verificada';
    try {
      const tiers = app.forum.attribute('ramonVerifiedTiers') as any[];
      const tier = Array.isArray(tiers) ? tiers.find((t: any) => t && t.id === tierId) : null;
      if (tier) {
        if (tier.color) color = tier.color;
        if (tier.label) label = tier.label;
      }
    } catch {
      /* extensão verified ausente */
    }
    return { color, label };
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
          {p.image ? <img src={`/assets/marketplace/${p.image}`} alt={p.name} /> : <i className="fas fa-box" />}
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
        <textarea
          className="FormControl MpSellerProfile-textarea"
          rows={3}
          maxlength={2000}
          placeholder={this.t('review_placeholder') as unknown as string}
          value={this.draftBody}
          oninput={(e: InputEvent) => (this.draftBody = (e.target as HTMLTextAreaElement).value)}
        />
        <Button className="Button Button--primary" loading={this.sending} onclick={() => this.submitReview()}>
          {this.t('submit')}
        </Button>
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
