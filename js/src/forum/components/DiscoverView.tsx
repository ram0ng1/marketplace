import app from 'flarum/forum/app';
import { api } from '../../common/utils/api';
import { cartStore } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';
import { cartPulse } from '../../common/utils/cartPulse';

declare const m: any;

type Product = {
  id: number;
  name: string;
  slug: string;
  package_name?: string | null;
  price: number;
  type: 'physical' | 'digital' | 'service';
  image: string | null;
  description: string | null;
  category: { id: number; name: string; slug: string; type: string } | null;
  rating: number;
  reviews_count?: number;
  is_open_source?: boolean;
  billing_cycle?: 'one_time' | 'monthly' | 'yearly';
  price_yearly?: number | null;
  already_owned?: boolean;
};

type Category = {
  id: number;
  name: string;
  slug: string;
};

type BundleProductRef = {
  id: number;
  name: string;
  image: string | null;
  package_name: string | null;
};

type Bundle = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  price: number;
  products_total: number;
  products: BundleProductRef[];
};

/**
 * Discover — lista de extensões no estilo "marketplace de premiums".
 * Grid de cards modernos com ícone tintado, preço como botão outline,
 * stats no rodapé e "Ver detalhes" azul. Load more central.
 */
export default class DiscoverView {
  products: Product[] = [];
  bundles: Bundle[] = [];
  categories: Category[] = [];
  loading = true;
  search = '';
  searchTimer: any = null;
  sort: 'newest' | 'price_asc' | 'price_desc' | 'name' = 'newest';
  selectedCategory: number | null = null;
  hasMore = false;
  loadingMore = false;
  perPage = 24;
  offset = 0;
  cartUnsub?: () => void;
  addingBundleId: number | null = null;

  oninit() {
    this.loadCategories();
    this.loadBundles();
    this.fetch(true);
    this.cartUnsub = cartStore.subscribe(() => m.redraw());
    cartStore.load().catch((e: any) => console.warn('[marketplace discover cart load]', e));
  }

  async loadBundles() {
    try {
      const r = await api('GET', '/marketplace/bundles');
      this.bundles = r.data ?? [];
      m.redraw();
    } catch {/* silent */}
  }

  async addBundle(bundle: Bundle) {
    if (this.addingBundleId) return;
    this.addingBundleId = bundle.id;
    m.redraw();
    try {
      await cartStore.addBundle(bundle.id);
      app.alerts.show({ type: 'success' }, this.t('bundle_added') as any || `Bundle "${bundle.name}" adicionado ao carrinho`);
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, this.t('bundle_add_error') as any || 'Erro ao adicionar bundle');
    } finally {
      this.addingBundleId = null;
      m.redraw();
    }
  }

  onremove() {
    this.cartUnsub?.();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.discover.' + k, vars);
  }

  async loadCategories() {
    try {
      const r = await api('GET', '/marketplace/categories');
      this.categories = r.data ?? [];
      m.redraw();
    } catch {/* silent */}
  }

  async fetch(reset = false) {
    if (reset) {
      this.offset = 0;
      this.loading = true;
      this.products = [];
    } else {
      this.loadingMore = true;
    }
    m.redraw();

    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.selectedCategory) params.set('category', String(this.selectedCategory));
    // NÃO força type=digital — o backend já esconde physical se a setting estiver off,
    // então deixamos `digital` + `service` aparecerem juntos no Discover.
    params.set('sort', this.sort);
    params.set('limit',  String(this.perPage));
    params.set('offset', String(this.offset));

    try {
      const r = await api('GET', '/marketplace/products?' + params.toString());
      const items = (r.data ?? []) as Product[];
      this.products = reset ? items : this.products.concat(items);
      this.hasMore = items.length >= this.perPage;
      this.offset += items.length;
    } catch {
      /* silent */
    } finally {
      this.loading = false;
      this.loadingMore = false;
      m.redraw();
    }
  }

  debouncedSearch() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.fetch(true), 300);
  }

  view() {
    return (
      <div className="MpShop">
        {this.renderHeader()}
        {this.renderSection()}
      </div>
    );
  }

  // Card de bundle no MESMO formato visual que MpShop-card (produto),
  // mantendo consistência da loja. Diferencia via chip "Pacote" + chip
  // "−X%" quando há economia. Card é um <a> que abre /bundle/:slug.
  renderBundleCard(b: Bundle) {
    const savings = b.products_total - b.price;
    const pct = b.products_total > 0 ? Math.round((savings / b.products_total) * 100) : 0;
    const color = this.colorFor(b.name);

    return (
      <a
        href={app.route('marketplace.bundle', { slug: b.slug })}
        config={m.route.link}
        className="MpShop-card MpShop-card--bundle"
        key={b.id}
      >
        <div className="MpShop-cardHead">
          <div
            className="MpShop-cardIcon"
            style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}
          >
            {b.image
              ? <img src={`/assets/marketplace/${b.image}`} alt="" />
              : <i className="fas fa-boxes" />}
          </div>
          <div className="MpShop-cardMain">
            <h3 className="MpShop-cardTitle">{b.name}</h3>
            <div className="MpShop-cardChips">
              <span className="MpChip MpChip--ot">
                <i className="fas fa-boxes" /> {this.t('bundle_chip') || 'Pacote'}
              </span>
              {savings > 0 && (
                <span className="MpChip MpChip--save">
                  <i className="fas fa-tag" /> −{pct}%
                </span>
              )}
              <span className="MpChip">
                <i className="fas fa-cubes" /> {b.products.length}
              </span>
              {savings > 0 && (
                <span className="MpChip MpChip--list" title={this.t('bundle_list_price') as string || 'Preço de lista'}>
                  <s>{formatMoney(b.products_total)}</s>
                </span>
              )}
            </div>
          </div>
          <div className="MpShop-priceBtn">
            {formatMoney(b.price)}
          </div>
        </div>

        <p className="MpShop-cardDesc">
          {b.description || this.t('bundle_default_desc') || 'Pacote com vários produtos juntos.'}
        </p>

        <div className="MpShop-cardFoot">
          <span className="MpShop-cardCategory">
            {b.products.slice(0, 3).map((p) => p.name).join(' · ')}
            {b.products.length > 3 && ` +${b.products.length - 3}`}
          </span>
          <span className="MpShop-cardDetails">
            {this.t('details') || 'Ver detalhes'} <i className="fas fa-chevron-right" />
          </span>
        </div>
      </a>
    );
  }

  renderHeader() {
    return (
      <header className="MpShop-header">
        <h1>{this.t('title')}</h1>
      </header>
    );
  }

  renderSection() {
    // Total de itens (soma de quantidades, não só linhas)
    const cart = cartStore.get();
    const totalInCart = cart.totals?.count
      ?? cart.items.reduce((sum, it) => sum + (it.quantity || 0), 0);
    return (
      <section className="MpShop-section">
        {/* Barra de ferramentas: busca + ordenação + carrinho juntos */}
        <div className="MpShop-toolbar">
          <div className="MpShop-searchWrap">
            <i className="fas fa-search" />
            <input
              type="text"
              placeholder={this.t('search_placeholder') as string}
              value={this.search}
              oninput={(e: InputEvent) => {
                this.search = (e.target as HTMLInputElement).value;
                this.debouncedSearch();
              }}
            />
          </div>
          {this.renderSortButton()}
          <a
            href={app.route('marketplace.cart')}
            config={m.route.link}
            className="MpBtn MpBtn--primary MpShop-cartBtn"
            {...cartPulse()}
          >
            <i className="fas fa-shopping-cart" /> {this.t('cart')} ({totalInCart})
          </a>
        </div>

        {this.loading ? (
          this.renderSkeleton()
        ) : (this.products.length === 0 && this.bundles.length === 0) ? (
          this.renderEmpty()
        ) : (
          <>
            <div className="MpShop-grid">
              {/* Bundles aparecem PRIMEIRO no mesmo grid dos produtos —
                  mesmo card visual, identificável pelos chips "Pacote"
                  e "−X%". Sem seção separada. */}
              {this.bundles.map((b) => this.renderBundleCard(b))}
              {this.products.map((p) => this.renderCard(p))}
            </div>
            {this.hasMore && (
              <div className="MpShop-loadMoreWrap">
                <button
                  type="button"
                  className="MpBtn MpBtn--outline"
                  disabled={this.loadingMore}
                  onclick={() => this.fetch(false)}
                >
                  {this.loadingMore
                    ? <i className="fas fa-circle-notch fa-spin" />
                    : <><i className="fas fa-plus" /> {this.t('load_more') || 'Carregar mais'}</>}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    );
  }

  renderSortButton() {
    const sortLabels: Record<string, string> = {
      newest:     this.t('sort_newest')     as any || 'Mais recentes',
      price_asc:  this.t('sort_price_asc')  as any || 'Menor preço',
      price_desc: this.t('sort_price_desc') as any || 'Maior preço',
      name:       this.t('sort_name')       as any || 'Nome',
    };
    return (
      <div className="MpShop-sortWrap">
        <select
          className="MpShop-sortSelect"
          value={this.sort}
          onchange={(e: Event) => {
            this.sort = (e.target as HTMLSelectElement).value as any;
            this.fetch(true);
          }}
        >
          {Object.entries(sortLabels).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </div>
    );
  }

  renderCard(p: Product) {
    const color = this.colorFor(p.name);
    const isRecurring = p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly';
    const isFree = !!p.is_open_source;
    // Backend (ListProductsController) já devolve already_owned por produto
    // — uma flag booleana que cobre tanto subscriptions ativas quanto OrderItems
    // pagos do usuário logado. Físicos sempre re-compráveis (não considerados).
    // Pool unique_per_buyer também é re-comprável por design (cada compra
    // entrega um arquivo novo do pool), então NUNCA mostramos badge owned.
    const owned = !!p.already_owned && p.type !== 'physical' && !p.unique_per_buyer;
    const priceLabel = isFree
      ? (this.t('free') || 'Grátis')
      : formatMoney(p.price);

    return (
      <a
        href={productUrl(p)}
        config={m.route.link}
        className="MpShop-card"
        key={p.id}
      >
        <div className="MpShop-cardHead">
          <div
            className="MpShop-cardIcon"
            style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}
          >
            {p.image
              ? <img src={`/assets/marketplace/${p.image}`} alt="" />
              : <i className={this.iconFor(p)} />
            }
          </div>
          <div className="MpShop-cardMain">
            <h3 className="MpShop-cardTitle">{p.name}</h3>
            {this.renderCardChips(p)}
          </div>
          {/* Preço: dual-billing mostra mensal + anual em duas linhas; senão, valor único. */}
          {!isFree && p.price_yearly && Number(p.price_yearly) > 0 ? (
            <div className="MpShop-priceBtn MpShop-priceBtn--dual">
              <div>{formatMoney(p.price)}<small>/{this.t('per_month_short') || 'mês'}</small></div>
              <div>{formatMoney(p.price_yearly)}<small>/{this.t('per_year_short') || 'ano'}</small></div>
            </div>
          ) : (
            <div className="MpShop-priceBtn">
              {priceLabel}
              {isRecurring && !isFree && <small>/{p.billing_cycle === 'yearly' ? (this.t('per_year_short') || 'ano') : (this.t('per_month_short') || 'mês')}</small>}
            </div>
          )}
          {owned && (
            <span
              className="MpShop-ownedBadge"
              data-tooltip={app.translator.trans('ramon-marketplace.forum.product.already_owned') as string}
              aria-label={app.translator.trans('ramon-marketplace.forum.product.already_owned') as string}
            >
              <i className="fas fa-check-circle" />
            </span>
          )}
        </div>

        <p className="MpShop-cardDesc">
          {p.description || this.t('no_description') || 'Sem descrição disponível.'}
        </p>

        <div className="MpShop-cardFoot">
          <span className="MpShop-cardCategory">
            {p.category?.name || (p.package_name ? p.package_name : '')}
          </span>
          <span className="MpShop-cardDetails">
            {this.t('details') || 'Ver detalhes'} <i className="fas fa-chevron-right" />
          </span>
        </div>
      </a>
    );
  }

  renderCardChips(p: Product) {
    // Ordem FIXA: billing (mensal/anual) → service → composer → oss → rating.
    // Garante que a mesma coluna do card sempre mostra a mesma info entre produtos.
    const chips: Array<{ icon: string; label: string; cls?: string }> = [];

    // Se o produto oferece os dois ciclos (price_yearly preenchido), mostra
    // "Mensal × Anual" pra deixar claro que o cliente escolhe — em vez do
    // valor fixo do billing_cycle padrão.
    const hasDual = p.price_yearly != null && Number(p.price_yearly) > 0
                    && (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly');
    if (hasDual) {
      chips.push({ icon: 'fas fa-sync-alt', label: this.t('monthly_or_yearly') as any || 'Mensal × Anual', cls: 'MpChip--sub' });
    } else if (p.billing_cycle === 'monthly') {
      chips.push({ icon: 'fas fa-sync-alt', label: this.t('monthly') as any || 'Mensal', cls: 'MpChip--sub' });
    } else if (p.billing_cycle === 'yearly') {
      chips.push({ icon: 'fas fa-sync-alt', label: this.t('yearly') as any || 'Anual', cls: 'MpChip--sub' });
    }

    if (p.type === 'service')           chips.push({ icon: 'fas fa-concierge-bell', label: this.t('service') as any || 'Serviço', cls: 'MpChip--ot' });
    if (p.package_name)                 chips.push({ icon: 'fab fa-php',      label: 'Composer',                                cls: 'MpChip--ot' });
    if (p.is_open_source)               chips.push({ icon: 'fas fa-code',     label: this.t('oss') as any || 'Open source',     cls: 'MpChip--sub' });
    // Pool unique_per_buyer: mostra "X restantes" quando o pool está
    // limitado/baixo. Inspira urgência (efeito "últimas unidades") sem
    // poluir cards com pool grande.
    if (p.unique_per_buyer) {
      const left = Number(p.pool_available ?? 0);
      // Strings vivem em forum.shop.* (compartilhadas com ProductPage),
      // por isso path completo aqui — o t() da DiscoverView prefixa com
      // forum.discover.* e devolveria a key bruta.
      const label = left > 0
        ? (app.translator.trans('ramon-marketplace.forum.shop.pool_left', { count: left }) as any || `${left} restantes`)
        : (app.translator.trans('ramon-marketplace.forum.shop.pool_sold_out') as any || 'Esgotado');
      chips.push({ icon: 'fas fa-ticket-alt', label, cls: 'MpChip--pool' });
    }
    if (p.rating > 0)                   chips.push({ icon: 'fas fa-star',     label: Number(p.rating).toFixed(1) });

    if (chips.length === 0) return null;
    return (
      <div className="MpShop-cardChips">
        {chips.slice(0, 3).map((c, i) => (
          <span key={i} className={'MpChip ' + (c.cls || '')}>
            <i className={c.icon} /> {c.label}
          </span>
        ))}
      </div>
    );
  }

  renderEmpty() {
    return (
      <div className="MpShop-empty">
        <i className="fas fa-search" />
        <p>{this.t('empty') || 'Nenhuma extensão encontrada.'}</p>
      </div>
    );
  }

  renderSkeleton() {
    return (
      <div className="MpShop-grid">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={String(i)} className="MpShop-cardSkel">
            <div className="MpShop-skelHead">
              <div className="MpShop-skelAvatar shimmer" />
              <div className="MpShop-skelBody">
                <div className="MpShop-skelLine MpShop-skelLine--lg shimmer" />
                <div className="MpShop-skelLine MpShop-skelLine--sm shimmer" />
              </div>
            </div>
            <div className="MpShop-skelLine MpShop-skelLine--full shimmer" />
            <div className="MpShop-skelLine MpShop-skelLine--md shimmer" />
          </div>
        ))}
      </div>
    );
  }

  iconFor(p: Product): string {
    if (p.package_name) return 'fab fa-php';
    const slug = p.category?.slug ?? '';
    if (slug.includes('theme'))    return 'fas fa-palette';
    if (slug.includes('language')) return 'fas fa-language';
    return 'fas fa-cloud-download-alt';
  }

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }
}
