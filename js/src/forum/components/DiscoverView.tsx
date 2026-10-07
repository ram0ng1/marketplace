import app from 'flarum/forum/app';
import MpSkeleton from './MpSkeleton';
import { api } from '../../common/utils/api';
import { takePreload } from '../../common/utils/preload';
import { cartStore } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';
import { cartPulse } from '../../common/utils/cartPulse';
import { cartAddFeedback } from '../../common/utils/cartAddFeedback';
import MpSortDropdown from './MpSortDropdown';
import { mpImage } from '../../common/utils/mpImage';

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
  featured?: boolean;
  on_sale?: boolean;
  sale_price?: number | null;
  billing_cycle?: 'one_time' | 'monthly' | 'yearly';
  price_yearly?: number | null;
  already_owned?: boolean;
  unique_per_buyer?: boolean;
  pool_available?: number;
  is_book?: boolean;
  book?: { authors: string | null; format: string } | null;
  seller?: { store_name: string; username: string | null; rating: number; rating_count: number } | null;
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
  sort: 'newest' | 'trending' | 'price_asc' | 'price_desc' | 'name' = 'newest';
  selectedCategory: number | null = null;
  tags: Array<{ name: string; slug: string; count: number }> = [];
  tagsLoading = false;
  selectedTag: string | null = null;
  hasMore = false;
  loadingMore = false;
  perPage = 24;
  offset = 0;
  cartUnsub?: () => void;
  addingBundleId: number | null = null;

  oninit() {
    // Preload do boot (PreloadPageData): grade, categorias, tags e bundles já
    // chegam no HTML da própria página. A loja pinta completa no 1º paint e
    // não gasta os 4 round-trips (cada um custa um boot inteiro do Flarum).
    // Sem preload — navegação SPA, ou falha no servidor — cai no load normal.
    const cats = takePreload<{ data?: Category[] }>('shop_categories');
    if (cats) this.categories = cats.data ?? [];
    else this.loadCategories();

    const tags = takePreload<{ data?: Array<{ name: string; slug: string; count: number }> }>('shop_tags');
    if (tags) this.tags = tags.data ?? [];
    else this.loadTags();

    const bundles = takePreload<{ data?: Bundle[] }>('shop_bundles');
    if (bundles) this.bundles = bundles.data ?? [];
    else this.loadBundles();

    // O preload usa os MESMOS params do 1º fetch (sort=newest, offset=0,
    // limit=perPage), então `hasMore`/`offset` continuam consistentes com a
    // paginação de "carregar mais".
    const products = takePreload<{ data?: Product[] }>('shop_products');
    if (products) {
      const items = products.data ?? [];
      this.products = items;
      this.hasMore = items.length >= this.perPage;
      this.offset = items.length;
      this.loading = false;
    } else {
      this.fetch(true);
    }

    this.cartUnsub = cartStore.subscribe(() => m.redraw());
    cartStore.ensureFresh().catch((e: any) => console.warn('[marketplace discover cart load]', e));
  }

  async loadBundles() {
    try {
      const r = await api('GET', '/marketplace/bundles');
      this.bundles = r.data ?? [];
      m.redraw();
    } catch {
      /* silent */
    }
  }

  async addBundle(bundle: Bundle) {
    if (this.addingBundleId) return;
    this.addingBundleId = bundle.id;
    m.redraw();
    try {
      await cartStore.addBundle(bundle.id);
      cartAddFeedback.success(null);
      app.alerts.show({ type: 'success' }, (this.t('bundle_added') as unknown as string) || `Bundle "${bundle.name}" adicionado ao carrinho`);
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, (this.t('bundle_add_error') as unknown as string) || 'Erro ao adicionar bundle');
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
    } catch {
      /* silent */
    }
  }

  async loadTags() {
    this.tagsLoading = true;
    try {
      const r = await api('GET', '/marketplace/tags');
      this.tags = r.data ?? [];
    } catch {
      /* silent */
    } finally {
      this.tagsLoading = false;
      m.redraw();
    }
  }

  toggleTag(slug: string) {
    this.selectedTag = this.selectedTag === slug ? null : slug;
    this.fetch(true);
  }

  renderTagFacet() {
    // Enquanto as tags não chegam, a fileira fica reservada com chips vazios:
    // sem isso ela nasce depois e empurra a grade inteira para baixo. Some se
    // a loja não tiver tag nenhuma (aí não há fileira no conteúdo real).
    if (!this.tags.length) {
      if (!this.tagsLoading) return null;
      return (
        <div className="MpShop-tags MpSkel-mirror" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div className={'MpSkel MpSkel--chip MpSkel--' + (i === 1 ? 'chip-md' : 'chip-sm')} key={String(i)} />
          ))}
        </div>
      );
    }
    return (
      <div className="MpShop-tags">
        {this.tags.map((t) => (
          <button
            type="button"
            key={t.slug}
            className={'MpTagChip' + (this.selectedTag === t.slug ? ' is-active' : '')}
            onclick={() => this.toggleTag(t.slug)}
          >
            {t.name} <span className="MpTagChip-count">{t.count}</span>
          </button>
        ))}
      </div>
    );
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
    if (this.selectedTag) params.set('tag', this.selectedTag);
    // NÃO força type=digital — o backend já esconde physical se a setting estiver off,
    // então deixamos `digital` + `service` aparecerem juntos no Discover.
    params.set('sort', this.sort);
    params.set('limit', String(this.perPage));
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
      <a href={app.route('marketplace.bundle', { slug: b.slug })} config={m.route.link} className="MpShop-card MpShop-card--bundle" key={b.id}>
        <div className="MpShop-cardHead">
          <div className="MpShop-cardIcon" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as unknown as Record<string, string>}>
            {b.image ? <img {...mpImage(b.image)} alt="" loading="lazy" /> : <i className="fas fa-boxes" />}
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
                <span className="MpChip MpChip--list" title={(this.t('bundle_list_price') as unknown as string) || 'Preço de lista'}>
                  <s>{formatMoney(b.products_total)}</s>
                </span>
              )}
            </div>
          </div>
          <div className="MpShop-priceBtn">{formatMoney(b.price)}</div>
        </div>

        <p className="MpShop-cardDesc">{b.description || this.t('bundle_default_desc') || 'Pacote com vários produtos juntos.'}</p>

        <div className="MpShop-cardFoot">
          <span className="MpShop-cardCategory">
            {b.products
              .slice(0, 3)
              .map((p) => p.name)
              .join(' · ')}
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
    const totalInCart = cart.totals?.count ?? cart.items.reduce((sum, it) => sum + (it.quantity || 0), 0);
    return (
      <section className="MpShop-section">
        {/* Barra de ferramentas: busca + ordenação + carrinho juntos */}
        <div className="MpShop-toolbar">
          <div className="MpShop-searchWrap">
            <i className="fas fa-search" />
            <input
              type="text"
              placeholder={this.t('search_placeholder') as unknown as string}
              value={this.search}
              oninput={(e: InputEvent) => {
                this.search = (e.target as HTMLInputElement).value;
                this.debouncedSearch();
              }}
            />
          </div>
          {this.renderSortButton()}
          <a href={app.route('marketplace.cart')} config={m.route.link} className="MpBtn MpBtn--primary MpShop-cartBtn" {...cartPulse()}>
            <i className="fas fa-shopping-cart" /> {this.t('cart')} ({totalInCart})
          </a>
        </div>

        {this.renderTagFacet()}

        {this.loading ? (
          this.renderSkeleton()
        ) : this.products.length === 0 && this.bundles.length === 0 ? (
          this.renderEmpty()
        ) : (
          <>
            <div className="MpShop-grid">
              {this.bundles.map((b) => this.renderBundleCard(b))}
              {this.products.map((p) => this.renderCard(p))}
            </div>
            {this.hasMore && (
              <div className="MpShop-loadMoreWrap">
                <button type="button" className="MpBtn MpBtn--outline" disabled={this.loadingMore} onclick={() => this.fetch(false)}>
                  {this.loadingMore ? (
                    <i className="fas fa-circle-notch fa-spin" />
                  ) : (
                    <>
                      <i className="fas fa-plus" /> {this.t('load_more') || 'Carregar mais'}
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    );
  }

  renderSortButton() {
    // Mantemos o mapa de labels aqui (e não dentro do componente) porque ele
    // depende do translator do app + dos fallbacks específicos da loja.
    const sortOptions = [
      { key: 'newest', label: (this.t('sort_newest') as unknown as string) || 'Mais recentes' },
      { key: 'trending', label: (this.t('sort_trending') as unknown as string) || 'Em alta' },
      { key: 'price_asc', label: (this.t('sort_price_asc') as unknown as string) || 'Menor preço' },
      { key: 'price_desc', label: (this.t('sort_price_desc') as unknown as string) || 'Maior preço' },
      { key: 'name', label: (this.t('sort_name') as unknown as string) || 'Nome' },
    ];
    return (
      <MpSortDropdown
        options={sortOptions}
        currentKey={this.sort}
        onChange={(k: string) => {
          this.sort = k as DiscoverView['sort'];
          this.fetch(true);
        }}
      />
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
    const onSale = !!p.on_sale && p.sale_price != null;
    const priceLabel = isFree ? this.t('free') || 'Grátis' : formatMoney(onSale ? (p.sale_price as number) : p.price);

    return (
      <a href={productUrl(p)} config={m.route.link} className="MpShop-card" key={p.id}>
        <div className="MpShop-cardHead">
          <div className="MpShop-cardIcon" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as unknown as Record<string, string>}>
            {p.image ? <img {...mpImage(p.image)} alt="" loading="lazy" /> : <i className={this.iconFor(p)} />}
          </div>
          <div className="MpShop-cardMain">
            <h3 className="MpShop-cardTitle">{p.name}</h3>
            {this.renderCardChips(p)}
          </div>
          {/* Preço: dual-billing mostra mensal + anual em duas linhas; senão, valor único. */}
          {!isFree && p.price_yearly && Number(p.price_yearly) > 0 ? (
            <div className="MpShop-priceBtn MpShop-priceBtn--dual">
              <div>
                {formatMoney(p.price)}
                <small>/{this.t('per_month_short') || 'mês'}</small>
              </div>
              <div>
                {formatMoney(p.price_yearly)}
                <small>/{this.t('per_year_short') || 'ano'}</small>
              </div>
            </div>
          ) : (
            <div className={'MpShop-priceBtn' + (onSale ? ' MpShop-priceBtn--sale' : '')}>
              {onSale && <s className="MpShop-priceWas">{formatMoney(p.price)}</s>}
              {priceLabel}
              {isRecurring && !isFree && (
                <small>/{p.billing_cycle === 'yearly' ? this.t('per_year_short') || 'ano' : this.t('per_month_short') || 'mês'}</small>
              )}
            </div>
          )}
          {owned && (
            <span
              className="MpShop-ownedBadge"
              data-tooltip={app.translator.trans('ramon-marketplace.forum.product.already_owned') as unknown as string}
              aria-label={app.translator.trans('ramon-marketplace.forum.product.already_owned') as unknown as string}
            >
              <i className="fas fa-check-circle" />
            </span>
          )}
        </div>

        {p.description && p.description.trim() !== '' ? (
          <p className="MpShop-cardDesc">{p.description}</p>
        ) : (
          <p className="MpShop-cardDesc MpShop-cardDesc--muted">{this.fallbackDesc(p)}</p>
        )}

        <div className="MpShop-cardFoot">
          {p.seller ? (
            this.renderSellerTag(p.seller)
          ) : (
            <span className="MpShop-cardCategory">{p.category?.name || (p.package_name ? p.package_name : '')}</span>
          )}
          <span className="MpShop-cardDetails">
            {this.t('details') || 'Ver detalhes'} <i className="fas fa-chevron-right" />
          </span>
        </div>
      </a>
    );
  }

  renderSellerTag(seller: NonNullable<Product['seller']>) {
    return (
      <span
        className="MpShop-cardSeller"
        role="link"
        title={(this.t('by_seller', { name: seller.store_name }) as unknown as string) || seller.store_name}
        onclick={(e: Event) => {
          e.preventDefault();
          e.stopPropagation();
          if (seller.username) m.route.set(app.route('marketplace.user_seller', { username: seller.username }));
        }}
      >
        <i className="fas fa-store" /> {seller.store_name}
        {seller.rating > 0 && (
          <span className="MpShop-cardSeller-rating">
            <i className="fas fa-star" /> {seller.rating.toFixed(1)}
          </span>
        )}
      </span>
    );
  }

  renderCardChips(p: Product) {
    // Ordem FIXA: billing (mensal/anual) → service → composer → oss → rating.
    // Garante que a mesma coluna do card sempre mostra a mesma info entre produtos.
    const chips: Array<{ icon: string; label: string; cls?: string }> = [];

    if (p.featured) {
      chips.push({ icon: 'fas fa-star', label: (this.t('staff_pick') as unknown as string) || 'Staff pick', cls: 'MpChip--featured' });
    }

    // Se o produto oferece os dois ciclos (price_yearly preenchido), mostra
    // "Mensal × Anual" pra deixar claro que o cliente escolhe — em vez do
    // valor fixo do billing_cycle padrão.
    const hasDual = p.price_yearly != null && Number(p.price_yearly) > 0 && (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly');
    if (hasDual) {
      chips.push({ icon: 'fas fa-sync-alt', label: (this.t('monthly_or_yearly') as unknown as string) || 'Mensal × Anual', cls: 'MpChip--sub' });
    } else if (p.billing_cycle === 'monthly') {
      chips.push({ icon: 'fas fa-sync-alt', label: (this.t('monthly') as unknown as string) || 'Mensal', cls: 'MpChip--sub' });
    } else if (p.billing_cycle === 'yearly') {
      chips.push({ icon: 'fas fa-sync-alt', label: (this.t('yearly') as unknown as string) || 'Anual', cls: 'MpChip--sub' });
    }

    if (p.is_book) chips.push({ icon: 'fas fa-book', label: (this.t('book_chip') as unknown as string) || 'Livro', cls: 'MpChip--ot' });
    if (p.type === 'service')
      chips.push({ icon: 'fas fa-concierge-bell', label: (this.t('service') as unknown as string) || 'Serviço', cls: 'MpChip--ot' });
    if (p.package_name) chips.push({ icon: 'fab fa-php', label: 'Composer', cls: 'MpChip--ot' });
    if (p.is_open_source) chips.push({ icon: 'fas fa-code', label: (this.t('oss') as unknown as string) || 'Open source', cls: 'MpChip--sub' });
    // Pool unique_per_buyer: mostra "X restantes" quando o pool está
    // limitado/baixo. Inspira urgência (efeito "últimas unidades") sem
    // poluir cards com pool grande.
    if (p.unique_per_buyer) {
      const left = Number(p.pool_available ?? 0);
      // Strings vivem em forum.shop.* (compartilhadas com ProductPage),
      // por isso path completo aqui — o t() da DiscoverView prefixa com
      // forum.discover.* e devolveria a key bruta.
      const label =
        left > 0
          ? (app.translator.trans('ramon-marketplace.forum.shop.pool_left', { count: left }) as unknown as string) || `${left} restantes`
          : (app.translator.trans('ramon-marketplace.forum.shop.pool_sold_out') as unknown as string) || 'Esgotado';
      chips.push({ icon: 'fas fa-ticket-alt', label, cls: 'MpChip--pool' });
    }
    if (p.rating > 0) chips.push({ icon: 'fas fa-star', label: Number(p.rating).toFixed(1) });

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
        <p>{this.t('empty') || 'Nenhum produto encontrado.'}</p>
      </div>
    );
  }

  renderSkeleton() {
    return <MpSkeleton variant="cards" count={this.perPage > 6 ? 6 : this.perPage} />;
  }

  /**
   * Descritor curto por tipo quando o produto não tem descrição — evita o card
   * com corpo vazio (mantém altura uniforme com conteúdo útil em vez de vão).
   */
  fallbackDesc(p: Product): string {
    if (p.is_book) return (this.t('book_chip') as unknown as string) || 'Livro digital';
    if (p.type === 'service') return (this.t('service') as unknown as string) || 'Serviço';
    if (p.package_name) return (this.t('composer_desc') as unknown as string) || 'Extensão / pacote Composer';
    if (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly') return (this.t('subscription_desc') as unknown as string) || 'Assinatura';
    return (this.t('digital_desc') as unknown as string) || 'Produto digital';
  }

  iconFor(p: Product): string {
    if (p.package_name) return 'fab fa-php';
    const slug = p.category?.slug ?? '';
    if (slug.includes('theme')) return 'fas fa-palette';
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
