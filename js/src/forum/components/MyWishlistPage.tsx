import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { renderLoginRequired } from '../utils/loginGuard';
import { wishlistStore } from '../utils/wishlist';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

/**
 * Página "Minha lista de desejos": grade dos produtos que o comprador salvou,
 * com link, preço atual e remover. Consome o mesmo endpoint que alimenta o
 * store; os cards seguem o shape padrão da loja.
 */
export default class MyWishlistPage extends Page {
  items: any[] = [];
  loading = true;
  errored = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.wishlist.' + k, vars);
  }

  async load() {
    if (!app.session.user) {
      this.loading = false;
      return;
    }
    this.loading = true;
    this.errored = false;
    m.redraw();
    try {
      const r = await apiPreload('wishlist', '/marketplace/my/wishlist');
      this.items = r.data ?? [];
    } catch (e) {
      this.errored = true;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async remove(id: number) {
    const prev = this.items;
    // Remoção otimista da grade; o store faz o DELETE de fato.
    this.items = this.items.filter((p) => Number(p.id) !== Number(id));
    m.redraw();
    try {
      await wishlistStore.remove(id);
    } catch {
      this.items = prev;
      m.redraw();
      app.alerts.show({ type: 'error' }, this.t('remove_failed'));
    }
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    return (
      <div className="MpAccount MpWishlist">
        {MpNavHelper()}
        <header className="MpAccount-header">
          <div className="MpAccount-headerTitle">
            <h1>{this.t('title')}</h1>
            <span className="MpAccount-count">{this.loading ? '' : this.items.length}</span>
          </div>
        </header>
        <section className="MpAccount-section">{this.renderBody()}</section>
      </div>
    );
  }

  renderBody() {
    if (this.loading) {
      // Mesmo card da lista: imagem, nome/loja/preço e a coluna de ações.
      return (
        <div className="MpWishlist-grid MpSkel-mirror" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div className="MpWishlist-card" key={String(i)}>
              <div className="MpWishlist-cardImg">
                <div className="MpSkel MpSkel--fill" />
              </div>
              <div className="MpWishlist-cardBody">
                <div className="MpSkel MpSkel--line MpSkel--w-70" />
                <div className="MpSkel MpSkel--line MpSkel--w-40" />
                <div className="MpSkel MpSkel--line MpSkel--tx-sm" />
              </div>
              <div className="MpWishlist-cardActions">
                <div className="MpSkel MpSkel--cta MpSkel--tx-md" />
              </div>
            </div>
          ))}
        </div>
      );
    }
    if (this.errored) {
      return (
        <div className="MpWishlist-empty">
          <i className="fas fa-triangle-exclamation" />
          <p>{this.t('load_error')}</p>
          <button type="button" className="MpBtn MpBtn--outline" onclick={() => this.load()}>
            {this.t('retry')}
          </button>
        </div>
      );
    }
    if (this.items.length === 0) {
      return (
        <div className="MpWishlist-empty">
          <i className="far fa-heart" />
          <p>{this.t('empty')}</p>
          <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
            {this.t('browse')}
          </a>
        </div>
      );
    }
    return <div className="MpWishlist-grid">{this.items.map((p) => this.renderCard(p))}</div>;
  }

  renderCard(p: any) {
    const isFree = !!p.is_open_source;
    const href = app.route('marketplace.product', { id: p.id });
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
          <div className="MpWishlist-cardPrice">{isFree ? this.t('free_price') : formatMoney(p.price)}</div>
        </div>
        <div className="MpWishlist-cardActions">
          <a href={href} config={m.route.link} className="MpBtn MpBtn--small MpBtn--primary">
            {this.t('view')}
          </a>
          <button
            type="button"
            className="MpBtn MpBtn--small MpBtn--ghost"
            title={this.t('remove') as unknown as string}
            onclick={() => this.remove(p.id)}
          >
            <i className="fas fa-trash-alt" />
          </button>
        </div>
      </div>
    );
  }
}
