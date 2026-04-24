import app from 'flarum/forum/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';
import { cartStore } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';

type Product = {
  id: number;
  name: string;
  slug: string;
  price: number;
  type: 'physical' | 'digital';
  image: string | null;
  description: string | null;
  category: { id: number; name: string; slug: string; type: string } | null;
  rating: number;
  reviews_count?: number;
  is_open_source?: boolean;
  billing_cycle?: 'one_time' | 'monthly' | 'yearly';
};

type Category = {
  id: number;
  name: string;
  slug: string;
};

type Tab = { key: string; label: string; categorySlug: string | null };

/**
 * Layout estilo "Flarum Extension Manager / Discover": tabs de categoria,
 * busca, grid de cards compactos, paginação. Usado na loja quando "físicos"
 * está desativado (marketplace de extensões/idiomas/temas).
 */
export default class DiscoverView {
  products: Product[] = [];
  allCategories: Category[] = [];
  loading = true;
  search = '';
  activeTab = 'discover';
  page = 1;
  perPage = 24;

  oninit() {
    this.loadCategories().then(() => this.fetch());
  }

  t(k: string) {
    return app.translator.trans('ramon-marketplace.forum.discover.' + k);
  }

  async loadCategories() {
    const r = await api('GET', '/marketplace/categories');
    this.allCategories = r.data ?? [];
    m.redraw();
  }

  tabs(): Tab[] {
    // Tabs fixas do Discover — adapte aqui se quiser mais/menos
    const map: Array<[string, string, string | null]> = [
      ['discover',   'discover',   null],
      ['extensions', 'extensions', 'extension'],
      ['languages',  'languages',  'language'],
      ['themes',     'themes',     'theme'],
    ];
    return map
      .filter(([, , slug]) => slug === null || this.allCategories.some((c) => c.slug === slug))
      .map(([key, labelKey, slug]) => ({
        key,
        label: this.t(labelKey) as string,
        categorySlug: slug,
      }));
  }

  async fetch() {
    this.loading = true;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);

    const tab = this.tabs().find((t) => t.key === this.activeTab);
    if (tab?.categorySlug) {
      const cat = this.allCategories.find((c) => c.slug === tab.categorySlug);
      if (cat) params.set('category', String(cat.id));
    }
    params.set('sort', 'newest');
    params.set('limit', String(this.perPage));
    params.set('offset', String((this.page - 1) * this.perPage));

    const r = await api('GET', '/marketplace/products?' + params.toString());
    this.products = r.data ?? [];
    this.loading = false;
    m.redraw();
  }

  debouncedSearch() {
    clearTimeout((this as any)._st);
    (this as any)._st = setTimeout(() => {
      this.page = 1;
      this.fetch();
    }, 300);
  }

  selectTab(key: string) {
    if (this.activeTab === key) return;
    this.activeTab = key;
    this.page = 1;
    this.fetch();
  }

  view() {
    return (
      <div className="container MarketplaceDiscover">
        <div className="Tabs">
          <div className="Tabs-nav">
            {this.tabs().map((tab) => (
              <button
                key={tab.key}
                type="button"
                className="Button Button--link"
                {...(this.activeTab === tab.key ? { active: 'true' } : {})}
                onclick={() => this.selectTab(tab.key)}
              >
                <span className="Button-label">
                  <span className="Button-labelText">{tab.label}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="Tabs-content">
            <hr className="Tabs-divider" />
            <div className="MarketplaceDiscover-toolbar">
              <div className="MarketplaceDiscover-toolbar-primary">
                <div className="Input Input--withPrefix">
                  <i className="icon fas fa-search Input-prefix-icon" />
                  <input
                    type="text"
                    className="FormControl FormControl-alt"
                    placeholder={this.t('search_placeholder') as string}
                    value={this.search}
                    oninput={(e: InputEvent) => {
                      this.search = (e.target as HTMLInputElement).value;
                      this.debouncedSearch();
                    }}
                  />
                </div>
              </div>
            </div>
            {this.loading ? (
              <LoadingIndicator />
            ) : this.products.length === 0 ? (
              <div className="MarketplaceDiscover-empty">
                <i className="fas fa-box-open" />
                <p>{this.t('empty')}</p>
              </div>
            ) : (
              <div className="MarketplaceDiscover-list">
                <div className="MarketplaceDiscover-list-inner">
                  {this.products.map((p) => this.renderCard(p))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  renderCard(p: Product) {
    const href = app.route('marketplace.product', { id: p.id });
    const isRecurring = p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly';
    const isFree = p.is_open_source;

    return (
      <article className="ExtensionCard" key={p.id}>
        <div className="ExtensionCard-header">
          <a
            href={href}
            config={m.route.link}
            className="ExtensionIcon"
            style={this.iconStyle(p)}
            title={p.name}
          >
            {p.image ? (
              <img src={`/assets/marketplace/${p.image}`} alt="" />
            ) : (
              <i className={this.iconFor(p)} />
            )}
          </a>
          <h4 title={p.name}>
            <a href={href} config={m.route.link}>{p.name}</a>
          </h4>
          <div className="ExtensionCard-badges">
            {isFree && (
              <div className="Badge Badge--flat Badge--square" title={this.t('oss') as string}>
                <i className="fas fa-code Badge-icon" />
              </div>
            )}
            {isRecurring && (
              <div className="Badge Badge--flat Badge--square" title={this.t('subscription') as string} style={{ background: '#3f88f6', color: '#fff' }}>
                <i className="fas fa-sync-alt Badge-icon" />
              </div>
            )}
          </div>
          <div className="ExtensionCard-actions">
            <button
              type="button"
              className="Button Button--icon Button--flat"
              title={this.t('add_to_cart') as string}
              onclick={async (e: Event) => {
                e.preventDefault();
                e.stopPropagation();
                await cartStore.add(p.id, 1);
                app.alerts.show({ type: 'success' }, this.t('added'));
              }}
            >
              <i className="fas fa-cloud-arrow-down Button-icon" />
            </button>
          </div>
        </div>
        <div className="ExtensionCard-body">
          <p>{p.description || this.t('no_description')}</p>
        </div>
        <div className="ExtensionCard-footer">
          <div className="ExtensionCard-meta">
            <span>
              <i className="fas fa-tag" />
              {isFree
                ? this.t('free')
                : (
                  <>
                    {formatMoney(p.price)}
                    {isRecurring && (
                      <small style={{ color: 'var(--muted-color)' }}>
                        /{p.billing_cycle === 'yearly' ? this.t('per_year') : this.t('per_month')}
                      </small>
                    )}
                  </>
                )}
            </span>
            <a
              href={href}
              config={m.route.link}
              className="LinkButton Button Button--ua-reset Button--link Button--icon"
              title={this.t('view_details') as string}
            >
              <i className="fas fa-external-link-alt Button-icon" />
            </a>
          </div>
        </div>
      </article>
    );
  }

  /**
   * Paleta de cores determinística por produto (mimeta ExtensionManager).
   */
  iconStyle(p: Product): any {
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

  iconFor(p: Product): string {
    const slug = p.category?.slug ?? '';
    if (slug.includes('theme'))    return 'icon fas fa-palette';
    if (slug.includes('language')) return 'icon fas fa-language';
    if (p.type === 'digital')      return 'icon fas fa-box-open';
    return 'icon fas fa-box';
  }
}
