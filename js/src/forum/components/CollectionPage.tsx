import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import MpSkeleton from './MpSkeleton';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

/**
 * Vitrine de uma coleção: cabeçalho + grade dos produtos na ordem curada.
 */
export default class CollectionPage extends Page {
  data: any = null;
  loading = true;
  notFound = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.collections.' + k, vars);
  }

  get slug(): string {
    return m.route.param('slug');
  }

  async load() {
    this.loading = true;
    this.notFound = false;
    m.redraw();
    try {
      const r = await apiPreload('collection', '/marketplace/collections/' + encodeURIComponent(this.slug));
      this.data = r.data ?? null;
      app.setTitle(extractText(this.data?.name ?? this.t('title')));
    } catch (e: any) {
      this.notFound = true;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  view() {
    return (
      <div className="MpAccount MpCollection">
        {MpNavHelper()}
        {this.loading ? (
          <MpSkeleton variant="cards" count={3} />
        ) : this.notFound || !this.data ? (
          <section className="MpAccount-section">
            <p className="MpWishlist-empty">{this.t('not_found')}</p>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
              {this.t('back_to_shop')}
            </a>
          </section>
        ) : (
          <>
            <header className="MpAccount-header">
              <div className="MpAccount-headerTitle">
                <h1>{this.data.name}</h1>
                {this.data.description && <span className="MpAccount-count">{this.data.description}</span>}
              </div>
            </header>
            <section className="MpAccount-section">
              {(this.data.products ?? []).length === 0 ? (
                <p className="MpWishlist-empty">{this.t('no_products')}</p>
              ) : (
                <div className="MpWishlist-grid">{this.data.products.map((p: any) => this.renderCard(p))}</div>
              )}
            </section>
          </>
        )}
      </div>
    );
  }

  renderCard(p: any) {
    const isFree = !!p.is_open_source;
    const href = app.route('marketplace.product', { id: p.id });
    const onSale = !!p.on_sale && p.sale_price != null;
    return (
      <div className="MpWishlist-card" key={p.id}>
        <a href={href} config={m.route.link} className="MpWishlist-cardImg">
          {p.image ? <img {...mpImage(p.image)} alt="" loading="lazy" /> : <i className="fas fa-box-open" />}
        </a>
        <div className="MpWishlist-cardBody">
          <a href={href} config={m.route.link} className="MpWishlist-cardName">
            {p.name}
          </a>
          {p.seller?.store_name && <div className="MpWishlist-cardSeller">{p.seller.store_name}</div>}
          <div className="MpWishlist-cardPrice">
            {isFree ? (
              this.t('free_price')
            ) : onSale ? (
              <>
                <s className="MpShop-priceWas">{formatMoney(p.price)}</s> {formatMoney(p.sale_price)}
              </>
            ) : (
              formatMoney(p.price)
            )}
          </div>
        </div>
        <div className="MpWishlist-cardActions">
          <a href={href} config={m.route.link} className="MpBtn MpBtn--small MpBtn--primary">
            {this.t('view')}
          </a>
        </div>
      </div>
    );
  }
}
