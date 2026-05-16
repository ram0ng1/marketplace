import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import Button from 'flarum/common/components/Button';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';
import { cartStore } from '../../common/utils/cartStore';
import { cartAddFeedback } from '../../common/utils/cartAddFeedback';
import { productUrl } from '../../common/utils/productUrl';
import DiscoverView from './DiscoverView';
import type Mithril from 'mithril';

type Product = {
  id: number;
  name: string;
  slug: string;
  price: number;
  shipping_cost: number;
  stock: number;
  type: 'physical' | 'digital';
  image: string | null;
  description: string | null;
  category: { id: number; name: string; slug: string; type: string } | null;
  rating: number;
  reviews_count?: number;
  is_open_source?: boolean;
  billing_cycle?: 'one_time' | 'monthly' | 'yearly';
  already_owned?: boolean;
};

type Category = { id: number; name: string; slug: string; type: string; products_count?: number };

export default class ShopPage extends Page {
  products: Product[] = [];
  categories: Category[] = [];
  loading = true;
  search = '';
  selectedCategory: number | null = null;
  selectedType: 'all' | 'physical' | 'digital' | 'pool' | 'service' = 'all';
  sort: 'newest' | 'price_asc' | 'price_desc' | 'name' = 'newest';
  searchTimer: any = null;

  oninit(vnode: Mithril.Vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MarketplaceShopPage MpShop-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.discover.title')));
    const slug = m.route.param('slug');
    if (slug) this.selectedCategoryBySlug(slug);
    this.loadCategories();
    this.fetch();
  }

  async selectedCategoryBySlug(slug: string) {
    await this.loadCategories();
    const c = this.categories.find((x) => x.slug === slug);
    if (c) this.selectedCategory = c.id;
    await this.fetch();
  }

  async loadCategories() {
    try {
      const r = await api('GET', '/marketplace/categories');
      this.categories = r.data ?? [];
    } catch (e) {
      // Falha em categorias é tolerável — produtos seguem listando sem o
      // filtro lateral. Loga pra debug.
      console.warn('[marketplace shop] loadCategories failed:', e);
      this.categories = [];
    }
    m.redraw();
  }

  async fetch() {
    this.loading = true;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.selectedCategory) params.set('category', String(this.selectedCategory));
    // Pool é sub-filtro de digital (digital + unique_per_buyer=true).
    // Backend aceita ?pool=1 pra restringir; type=digital sozinho mistura
    // digital regular + pool — não queremos isso aqui.
    if (this.selectedType === 'pool') {
      params.set('type', 'digital');
      params.set('pool', '1');
    } else if (this.selectedType === 'digital') {
      params.set('type', 'digital');
      params.set('pool', '0'); // só digital regular (não-pool)
    } else if (this.selectedType !== 'all') {
      params.set('type', this.selectedType);
    }
    params.set('sort', this.sort);
    try {
      const r = await api('GET', '/marketplace/products?' + params.toString());
      this.products = r.data ?? [];
    } catch (e) {
      console.warn('[marketplace shop] fetch products failed:', e);
      this.products = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  debouncedSearch() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.fetch(), 300);
  }

  view() {
    // Loja unificada: SEMPRE usa o DiscoverView, independente da
    // setting `marketplace_physical_enabled`. O DiscoverView já entende
    // todos os tipos (physical/digital/service) e bundles, mantendo
    // visual consistente. O layout antigo (estilo ExtensionManager
    // abaixo) ficou unreachable mas foi mantido para histórico.
    return (
      <div>
        {MpNavHelper()}
        <DiscoverView />
      </div>
    );
    // eslint-disable-next-line no-unreachable
    const t = (k: string, vars?: any) => app.translator.trans('ramon-marketplace.forum.shop.' + k, vars);
    const physicalCount = this.products.filter((p) => p.type === 'physical').length;
    const digitalCount = this.products.filter((p) => p.type === 'digital').length;

    return (
      <div className="container MarketplaceShop">
        {MpNavHelper()}
        <header className="MarketplaceShop-header">
          <div className="MarketplaceShop-heroText">
            <h1>{t('title')}</h1>
            <p>{t('subtitle')}</p>
          </div>
          <div className="MarketplaceShop-heroMeta">
            <span className="MarketplaceShop-heroMeta-stat">
              <strong>{this.products.length}</strong> {t('stat_products')}
            </span>
            <span className="MarketplaceShop-heroMeta-stat">
              <strong>{this.categories.length}</strong> {t('stat_categories')}
            </span>
          </div>
        </header>

        <div className="MarketplaceShop-toolbar">
          <div className="MarketplaceShop-search">
            <i className="fas fa-search" />
            <input
              className="FormControl"
              type="search"
              placeholder={t('search_placeholder') as unknown as string}
              value={this.search}
              oninput={(e: InputEvent) => {
                this.search = (e.target as HTMLInputElement).value;
                this.debouncedSearch();
              }}
            />
          </div>
          <div className="MarketplaceShop-select">
            <select
              className="FormControl"
              value={this.sort}
              onchange={(e: Event) => {
                this.sort = (e.target as HTMLSelectElement).value as any;
                this.fetch();
              }}
            >
              <option value="newest">{t('sort.newest')}</option>
              <option value="price_asc">{t('sort.price_asc')}</option>
              <option value="price_desc">{t('sort.price_desc')}</option>
              <option value="name">{t('sort.name')}</option>
            </select>
          </div>
        </div>

        <div className="MarketplaceShop-types">
          {[
            { k: 'all', label: t('all_types'), icon: 'fa-th' },
            ...(app.forum.attribute('marketplace_physical_enabled') !== false ? [{ k: 'physical', label: t('physical'), icon: 'fa-box' }] : []),
            ...(app.forum.attribute('marketplace_digital_enabled') !== false
              ? [{ k: 'digital', label: t('digital'), icon: 'fa-cloud-download-alt' }]
              : []),
            ...(app.forum.attribute('marketplace_pool_enabled') !== false
              ? [{ k: 'pool', label: (t('pool') as any) || 'Tickets', icon: 'fa-ticket-alt' }]
              : []),
            { k: 'service', label: t('service'), icon: 'fa-concierge-bell' },
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              className={`MarketplaceChip ${this.selectedType === t.k ? 'active' : ''}`}
              onclick={() => {
                this.selectedType = t.k as any;
                this.fetch();
              }}
            >
              <i className={`fas ${t.icon}`} />
              {t.label}
            </button>
          ))}
        </div>

        <div className="MarketplaceShop-body">
          <aside className="MarketplaceShop-sidebar">
            <h4>{t('categories')}</h4>
            <ul className="MarketplaceShop-catList">
              <li>
                <a
                  className={!this.selectedCategory ? 'active' : ''}
                  onclick={() => {
                    this.selectedCategory = null;
                    this.fetch();
                  }}
                >
                  <span>{t('all')}</span>
                </a>
              </li>
              {this.categories.map((c) => (
                <li key={c.id}>
                  <a
                    className={this.selectedCategory === c.id ? 'active' : ''}
                    onclick={() => {
                      this.selectedCategory = c.id;
                      this.fetch();
                    }}
                  >
                    <span>{c.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </aside>

          <section className="MarketplaceShop-grid">
            {this.loading ? (
              this.renderSkeletons()
            ) : this.products.length === 0 ? (
              <div className="MarketplaceShop-empty">
                <i className="fas fa-box-open" />
                <p>{t('no_products')}</p>
              </div>
            ) : (
              this.products.map((p) => this.renderCard(p))
            )}
          </section>
        </div>
      </div>
    );
  }

  renderSkeletons() {
    return [...Array(8)].map((_, i) => (
      <div className="MarketplaceSkeleton" key={i}>
        <div className="MarketplaceSkeleton-media" />
        <div className="MarketplaceSkeleton-body">
          <div className="MarketplaceSkeleton-line MarketplaceSkeleton-line--sm" />
          <div className="MarketplaceSkeleton-line MarketplaceSkeleton-line--lg" />
          <div className="MarketplaceSkeleton-line" />
        </div>
      </div>
    ));
  }

  renderCard(p: Product) {
    const t = (k: string) => app.translator.trans('ramon-marketplace.forum.shop.' + k);
    const outOfStock = p.type === 'physical' && p.stock <= 0;

    return (
      <article className="MarketplaceProductCard" key={p.id}>
        <a className="MarketplaceProductCard-media" href={productUrl(p)} config={m.route.link}>
          {p.image ? (
            <img src={`/assets/marketplace/${p.image}`} alt={p.name} loading="lazy" />
          ) : (
            <div className="MarketplaceProductCard-placeholder">
              <i className={`fas ${p.type === 'digital' ? 'fa-cloud-download-alt' : 'fa-box'}`} />
            </div>
          )}
          <div className="MarketplaceProductCard-badges">
            {p.type === 'digital' ? (
              <span className="MarketplaceProductCard-badge MarketplaceProductCard-badge--digital">
                <i className="fas fa-bolt" /> {t('digital')}
              </span>
            ) : (
              <span className="MarketplaceProductCard-badge MarketplaceProductCard-badge--physical">
                <i className="fas fa-truck" /> {t('physical')}
              </span>
            )}
            {p.is_open_source && (
              <span className="MarketplaceProductCard-badge MarketplaceProductCard-badge--oss">
                <i className="fas fa-code" /> {t('open_source')}
              </span>
            )}
            {(p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly') && (
              <span className="MarketplaceProductCard-badge MarketplaceProductCard-badge--sub">
                <i className="fas fa-sync-alt" /> {t('billing_' + p.billing_cycle)}
              </span>
            )}
            {outOfStock && <span className="MarketplaceProductCard-badge MarketplaceProductCard-badge--out">{t('out_of_stock')}</span>}
            {p.already_owned && p.type !== 'physical' && (
              <span
                className="MarketplaceProductCard-badge MarketplaceProductCard-badge--owned"
                title={app.translator.trans('ramon-marketplace.forum.product.already_owned') as unknown as string}
                aria-label={app.translator.trans('ramon-marketplace.forum.product.already_owned') as unknown as string}
              >
                <i className="fas fa-check-circle" />
              </span>
            )}
          </div>
          {!outOfStock && !(p.already_owned && p.type !== 'physical') && (
            <div className="MarketplaceProductCard-quickAdd">
              <Button
                className="Button Button--primary"
                icon="fas fa-cart-plus"
                title={t('add') as string}
                onclick={async (e: Event) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const btn = e.currentTarget as HTMLElement;
                  try {
                    await cartStore.add(p.id, 1);
                    cartAddFeedback.success(btn);
                    app.alerts.show({ type: 'success' }, t('added_to_cart'));
                  } catch (err: any) {
                    const code = err?.response?.error ?? '';
                    if (code === 'already_owned' || code.startsWith?.('bundle_already_owns')) {
                      app.alerts.show(
                        { type: 'warning' },
                        app.translator.trans('ramon-marketplace.forum.product.already_owned_alert') || 'Você já possui este produto.'
                      );
                      // Recarrega o listing pra atualizar already_owned no card.
                      this.fetch();
                    } else {
                      app.alerts.show({ type: 'error' }, t('add_error'));
                    }
                  }
                }}
              />
            </div>
          )}
        </a>
        <div className="MarketplaceProductCard-body">
          {p.category && <div className="MarketplaceProductCard-category">{p.category.name}</div>}
          <h3 className="MarketplaceProductCard-title">
            <a href={productUrl(p)} config={m.route.link}>
              {p.name}
            </a>
          </h3>
          {p.rating > 0 && (
            <div className="MarketplaceProductCard-meta">
              {this.renderStars(p.rating)}
              {p.reviews_count ? <span>({p.reviews_count})</span> : null}
            </div>
          )}
          <div className="MarketplaceProductCard-footer">
            {!p.is_open_source && (
              <span className="MarketplaceProductCard-price">
                {formatMoney(p.price)}
                {(p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly') && (
                  <small className="MarketplaceProductCard-priceCycle">
                    /{p.billing_cycle === 'yearly' ? t('per_year_short') : t('per_month_short')}
                  </small>
                )}
              </span>
            )}
            <Button
              className="Button Button--primary MarketplaceProductCard-addBtn"
              icon={p.already_owned && p.type !== 'physical' ? 'fas fa-check-circle' : 'fas fa-cart-plus'}
              disabled={outOfStock || (p.already_owned && p.type !== 'physical')}
              onclick={async (e: Event) => {
                e.preventDefault();
                e.stopPropagation();
                const btn = e.currentTarget as HTMLElement;
                try {
                  await cartStore.add(p.id, 1);
                  cartAddFeedback.success(btn);
                  app.alerts.show({ type: 'success' }, t('added_to_cart'));
                } catch (err: any) {
                  const code = err?.response?.error ?? '';
                  if (code === 'already_owned' || code.startsWith?.('bundle_already_owns')) {
                    app.alerts.show(
                      { type: 'warning' },
                      app.translator.trans('ramon-marketplace.forum.product.already_owned_alert') || 'Você já possui este produto.'
                    );
                    this.fetch();
                  } else {
                    app.alerts.show({ type: 'error' }, t('add_error'));
                  }
                }
              }}
            >
              {outOfStock
                ? t('out_of_stock')
                : p.already_owned && p.type !== 'physical'
                  ? app.translator.trans('ramon-marketplace.forum.product.already_owned') || 'Já possui'
                  : t('add')}
            </Button>
          </div>
        </div>
      </article>
    );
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
