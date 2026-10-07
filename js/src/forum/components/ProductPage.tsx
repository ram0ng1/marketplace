import app from 'flarum/forum/app';
import { confirmAsync } from '../../common/components/confirmAsync';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import MpSkeleton from './MpSkeleton';
import Button from 'flarum/common/components/Button';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { composerRequire, copyCommand } from '../../common/utils/clipboard';
import { formatMoney } from '../../common/utils/currency';
import { cartStore } from '../../common/utils/cartStore';
import { cartAddFeedback } from '../../common/utils/cartAddFeedback';
import WishlistButton from './WishlistButton';
import ReportProductModal from './ReportProductModal';
import LogInModal from 'flarum/forum/components/LogInModal';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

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
  tab: 'overview' | 'reviews' | 'changelog' | 'readme' = 'overview';
  readmeHtml: string | null = null;
  readmeLoading = false;
  readmeLoaded = false;
  clVersions: any[] = [];
  clTotal = 0;
  clOffset = 0;
  clLimit = 2;
  clLoading = false;
  clLoaded = false;
  lightboxIndex: number | null = null;
  // Estado pulse após "Adicionar ao carrinho": muda label/ícone por 2s,
  // então dá lugar ao estado persistente "Já no carrinho" (isInCart) —
  // evita que o cliente clique de novo e duplique o item sem perceber.
  justAddedToCart = false;
  justAddedTimer: any = null;
  reactivating = false;
  // Ciclo escolhido pelo cliente (mensal × anual). Inicializado em load()
  // baseado no billing_cycle do produto. Só usado quando has_dual_billing.
  selectedCycle: 'monthly' | 'yearly' = 'monthly';
  selectedLicense: 'regular' | 'extended' = 'regular';
  // Recomendações ("Você também pode gostar"): co-compra + mesma categoria.
  related: any[] = [];
  relatedLoaded = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpProduct-body';
    (app as any).mpProductType = null;
    this.load();
  }

  onremove(vnode: any) {
    super.onremove(vnode);
    document.body.style.overflow = '';
    (app as any).mpProductType = null;
    if (this.justAddedTimer) clearTimeout(this.justAddedTimer);
  }

  async reactivateSubscription(p: any) {
    if (this.reactivating || !p.existing_subscription_id) return;
    const ok = await confirmAsync({
      title: (this.t('product.reactivate_title') as unknown as string) || 'Reativar assinatura',
      message: (this.t('product.confirm_reactivate') as unknown as string) || 'Reativar a assinatura? Ela vai voltar a renovar normalmente.',
      confirmLabel: (this.t('product.reactivate_action') as unknown as string) || 'Reativar',
    });
    if (!ok) return;
    this.reactivating = true;
    m.redraw();
    try {
      await api('POST', `/marketplace/my/subscriptions/${p.existing_subscription_id}/reactivate`);
      p.subscription_cancelling = false;
      app.alerts.show({ type: 'success' }, this.t('product.reactivated') || 'Assinatura reativada');
    } catch (e: any) {
      const code = e?.response?.error ?? 'reactivate_error';
      app.alerts.show({ type: 'error' }, this.t('product.' + code) || this.t('product.reactivate_error') || 'Não foi possível reativar');
    } finally {
      this.reactivating = false;
      m.redraw();
    }
  }

  reportProduct(productId: number) {
    if (!app.session.user) {
      app.modal.show(LogInModal);
      return;
    }
    app.modal.show(ReportProductModal, { productId });
  }

  async addToCart(productId: number) {
    if (this.justAddedTimer) clearTimeout(this.justAddedTimer);
    // Feedback otimista: dispara NO CLIQUE, antes do round-trip de rede —
    // senão a "batida" verde do botão atrasa uns cento e poucos ms e o
    // clique parece não ter sido captado. Erro reverte abaixo.
    cartAddFeedback.success(null);
    this.justAddedToCart = true;
    m.redraw();
    // 2s: tempo suficiente pro cliente perceber a confirmação visual
    // antes do botão trocar pro estado persistente "Já no carrinho"
    // (isInCart). Aplica-se a todos os tipos (one-time, assinaturas,
    // serviços) — feedback consistente.
    this.justAddedTimer = setTimeout(() => {
      this.justAddedToCart = false;
      this.justAddedTimer = null;
      m.redraw();
    }, 2000);
    try {
      // Só passa cycle se o produto suporta dual-billing — caso contrário
      // o backend usa billing_cycle do produto como default.
      const cycle = this.product?.has_dual_billing ? this.selectedCycle : undefined;
      const licenseType = this.product?.has_extended_license && this.selectedLicense === 'extended' ? 'extended' : undefined;
      await cartStore.add(productId, this.qty, cycle, licenseType);
    } catch (e: any) {
      // Reverte o feedback otimista — a request falhou, o item não foi
      // pro carrinho de verdade.
      if (this.justAddedTimer) {
        clearTimeout(this.justAddedTimer);
        this.justAddedTimer = null;
      }
      this.justAddedToCart = false;
      m.redraw();
      const code = e?.response?.error ?? '';
      // Backend rejeita compra duplicada com error="already_owned" (ou
      // "bundle_already_owns:Nome" pra bundles). Recarregamos o produto
      // pra atualizar `already_subscribed` / `already_owned` e o botão
      // já alterna pro estado correto sozinho.
      if (code === 'already_owned' || code.startsWith?.('bundle_already_owns')) {
        app.alerts.show({ type: 'warning' }, this.t('product.already_owned_alert') || 'Você já possui este produto.');
        this.load();
        return;
      }
      app.alerts.show({ type: 'error' }, this.t('shop.add_error') || 'Erro ao adicionar');
    }
  }

  /** Produto já tem item correspondente no carrinho (persiste entre navegações). */
  isInCart(productId: number): boolean {
    return cartStore.get().items.some((i) => i.product_id === productId);
  }

  /** Ciclo efetivo: dual-billing usa selectedCycle, senão cai no billing_cycle. */
  effectiveCycle(p: any): 'monthly' | 'yearly' | 'one_time' {
    if (p.has_dual_billing) return this.selectedCycle;
    return p.billing_cycle || 'one_time';
  }

  /** Preço a exibir conforme o ciclo efetivo + tier de licença. */
  activePriceFor(p: any): number {
    if (p.has_extended_license && this.selectedLicense === 'extended') {
      return Number(p.extended_price || p.price);
    }
    if (p.has_dual_billing && this.selectedCycle === 'yearly') {
      return Number(p.price_yearly || p.price);
    }
    if (p.on_sale && p.sale_price != null) {
      return Number(p.sale_price);
    }
    return Number(p.price);
  }

  /** Preço "de" (riscado) quando há promoção ativa no tier regular. */
  strikePriceFor(p: any): number | null {
    if (p.on_sale && p.sale_price != null && this.selectedLicense !== 'extended' && !(p.has_dual_billing && this.selectedCycle === 'yearly')) {
      return Number(p.price);
    }
    return null;
  }

  async load() {
    this.loading = true;
    m.redraw();
    const vendor = m.route.param('vendor');
    const name = m.route.param('name');
    const slug = m.route.param('slug');
    const id = m.route.param('id');

    let endpoint: string;
    if (vendor && name) endpoint = `/marketplace/products/${vendor}/${name}`;
    else if (slug) endpoint = `/marketplace/items/${slug}`;
    else endpoint = `/marketplace/products/${id}`;

    try {
      const r = await apiPreload('product', endpoint);
      this.product = r.data;
      (app as any).mpProductType = this.product?.type ?? null;

      // Default do seletor de ciclo: o billing_cycle padrão do produto
      // (se o admin marcou "yearly", começa em yearly; senão monthly).
      if (this.product?.has_dual_billing) {
        this.selectedCycle = this.product.billing_cycle === 'yearly' ? 'yearly' : 'monthly';
      }

      // Atualiza título com nome do produto (SEO + UX da aba do navegador).
      if (this.product?.name) {
        app.setTitle(this.product.name);
      }

      // Sempre normaliza para URL canônica (pretty URL) quando chegou
      // via /product/:id ou quando a identificação pode ser melhorada.
      const canonical = this.canonicalUrl(this.product);
      const current = m.route.get();
      if (canonical && current && !current.startsWith(canonical)) {
        m.route.set(canonical, null, { replace: true });
        return;
      }

      if (this.product?.id) {
        const rv = await apiPreload('product_reviews', `/marketplace/products/${this.product.id}/reviews`);
        this.reviews = rv.data ?? [];
        this.reviewMeta = rv.meta ?? this.reviewMeta;
        // Recomendações: best-effort, não bloqueia o render do produto.
        this.loadRelated(this.product.id);
      }
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('product.load_error'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  // URL canônica: /extension/{vendor}/{name} se tem package_name,
  // /item/{slug} se tem slug, senão /product/{id} como último recurso.
  canonicalUrl(p: any): string | null {
    if (!p) return null;
    if (p.package_name && p.package_name.includes('/')) {
      const [v, n] = p.package_name.split('/');
      return app.route('marketplace.extension', { vendor: v, name: n });
    }
    if (p.slug) {
      return app.route('marketplace.item', { slug: p.slug });
    }
    return null;
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  // Cor derivada do nome do produto
  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  iconFor(p: any): string {
    if (p.package_name) return 'fab fa-php';
    const slug = p.category?.slug ?? '';
    if (slug.includes('theme')) return 'fas fa-palette';
    if (slug.includes('language')) return 'fas fa-language';
    if (p.type === 'digital') return 'fas fa-cloud-download-alt';
    return 'fas fa-box';
  }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    });
  }

  billingLabel(p: any): string {
    if (p.is_open_source) return this.t('shop.open_source') as unknown as string;
    // Em produtos com dual-billing o label segue o ciclo escolhido pelo
    // cliente — caso contrário mantém o billing_cycle do produto.
    const cycle = p.has_dual_billing ? this.selectedCycle : p.billing_cycle;
    if (cycle === 'monthly') return this.t('shop.billing_monthly') as unknown as string;
    if (cycle === 'yearly') return this.t('shop.billing_yearly') as unknown as string;
    return this.t('shop.billing_one_time') as unknown as string;
  }

  view() {
    if (this.loading) {
      return (
        <div className="MpProduct">
          {MpNavHelper()}
          {/* A rota /extension/{vendor}/{name} só resolve produto de pacote, então
              o skeleton já reserva a banda do `composer require`. */}
          <MpSkeleton variant="product" composer={!!m.route.param('vendor')} />
        </div>
      );
    }
    if (!this.product) {
      return (
        <div className="MpProduct">
          {MpNavHelper()}
          <div className="MpProduct-notFound">
            <i className="fas fa-exclamation-circle" />
            <p>{this.t('product.not_found') || 'Produto não encontrado'}</p>
          </div>
        </div>
      );
    }

    const p = this.product;
    if (p.type === 'course') return this.renderCourseView(p);
    const color = this.colorFor(p.name);
    const isFree = !!p.is_open_source;
    const isRecurring = p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly';
    const isPool = !!p.unique_per_buyer;
    const poolAvail = Number(p.pool_available ?? 0);
    const outOfStock = (p.type === 'physical' && p.stock <= 0) || (isPool && poolAvail <= 0);
    const isComposer = !!p.package_name;

    return (
      <div className="MpProduct">
        {MpNavHelper()}
        {/* Back */}
        <a href={app.route('marketplace.shop')} config={m.route.link} className="MpProduct-back">
          <i className="fas fa-chevron-left" /> {this.t('product.back_to_store') || 'Voltar à loja'}
        </a>

        {/* Hero */}
        <section className="MpProduct-hero">
          <div className="MpProduct-heroLeft">
            <div
              className={'MpProduct-heroIcon' + (p.is_book ? ' MpProduct-heroIcon--book' : '')}
              style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}
            >
              {p.image ? <img {...mpImage(p.image)} alt={p.name} /> : <i className={this.iconFor(p)} />}
            </div>
            <div className="MpProduct-heroMeta">
              <h1 className="MpProduct-title">{p.name}</h1>
              {p.seller && p.seller.username && (
                <a
                  href={app.route('marketplace.user_seller', { username: p.seller.username })}
                  config={m.route.link}
                  className="MpProduct-seller"
                  title={this.t('product.by_seller', { name: p.seller.store_name }) as unknown as string}
                >
                  <i className="fas fa-store" /> {p.seller.store_name}
                  {p.seller.rating > 0 && (
                    <span className="MpProduct-seller-rating">
                      <i className="fas fa-star" /> {Number(p.seller.rating).toFixed(1)} ({p.seller.rating_count})
                    </span>
                  )}
                </a>
              )}
              <div className="MpProduct-heroRow">
                {p.category && (
                  <span className="MpProduct-author">
                    <i className="fas fa-tag" /> {p.category.name}
                  </span>
                )}
                {p.category && <div className="MpProduct-dot" />}
                <div className="MpProduct-heroBadges">
                  {isFree && (
                    <span className="MpChip MpChip--sub">
                      <i className="fas fa-code" /> {this.t('shop.open_source') || 'Open source'}
                    </span>
                  )}
                  {isRecurring && (
                    <span className="MpChip MpChip--sub">
                      <i className="fas fa-sync-alt" />
                      {this.effectiveCycle(p) === 'yearly' ? this.t('shop.billing_yearly') : this.t('shop.billing_monthly')}
                    </span>
                  )}
                  {isComposer && (
                    <span className="MpChip MpChip--ot">
                      {/* eslint-disable-next-line i18n/no-hardcoded-text -- "Composer" é nome de produto */}
                      <i className="fab fa-php" /> Composer
                    </span>
                  )}
                  {p.visibility === 'private' && (
                    <span className="MpChip MpChip--private" data-tooltip={(this.t('shop.private_hint') as any) || 'Acesso restrito por convite'}>
                      <i className="fas fa-lock" />
                      {(this.t('shop.private_label') as any) || 'Privada'}
                    </span>
                  )}
                  {p.unique_per_buyer && (
                    <span
                      className="MpChip MpChip--pool"
                      data-tooltip={(this.t('shop.pool_hint') as any) || 'Cada compra entrega 1 arquivo único do pool'}
                    >
                      <i className="fas fa-ticket-alt" />
                      {(p.pool_available ?? 0) > 0
                        ? (this.t('shop.pool_left', { count: p.pool_available }) as any) || `${p.pool_available} restantes`
                        : (this.t('shop.pool_sold_out') as any) || 'Esgotado'}
                    </span>
                  )}
                  {p.rating > 0 && (
                    <span className="MpProduct-rating">
                      {this.renderStars(p.rating)}
                      <strong>{Number(p.rating).toFixed(1)}</strong>
                      {p.reviews_count ? <small>({p.reviews_count})</small> : null}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="MpProduct-heroRight">
            <div className="MpProduct-priceBlock">
              {isFree ? (
                <div className="MpProduct-priceFree">{this.t('shop.free') || 'Grátis'}</div>
              ) : (
                <>
                  <div className="MpProduct-priceAmount">
                    {this.strikePriceFor(p) != null && <s className="MpProduct-priceWas">{formatMoney(this.strikePriceFor(p) as number)}</s>}
                    {formatMoney(this.activePriceFor(p))}
                    {isRecurring && (
                      <small>/{this.effectiveCycle(p) === 'yearly' ? this.t('shop.per_year_short') : this.t('shop.per_month_short')}</small>
                    )}
                  </div>
                  <div className="MpProduct-priceLabel">{this.billingLabel(p)}</div>
                </>
              )}
            </div>

            {/* Seletor Regular × Estendida — só quando o admin definiu um
                preço de licença estendida (extended_price). */}
            {p.has_extended_license && (
              <div
                className="MpProduct-cycleSwitch MpProduct-licenseSwitch"
                role="radiogroup"
                aria-label={(this.t('shop.choose_license') as unknown as string) || 'Escolha a licença'}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={this.selectedLicense === 'regular'}
                  className={this.selectedLicense === 'regular' ? 'is-active' : ''}
                  onclick={() => {
                    this.selectedLicense = 'regular';
                    m.redraw();
                  }}
                >
                  {this.t('shop.license_regular') || 'Regular'}
                  <small>{formatMoney(p.price)}</small>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={this.selectedLicense === 'extended'}
                  className={this.selectedLicense === 'extended' ? 'is-active' : ''}
                  onclick={() => {
                    this.selectedLicense = 'extended';
                    m.redraw();
                  }}
                >
                  {this.t('shop.license_extended') || 'Estendida'}
                  <small>{formatMoney(p.extended_price)}</small>
                </button>
              </div>
            )}

            {/* Seletor mensal × anual — só aparece quando o produto tem
                ambos preços configurados (admin marcou "ciclo dual"). */}
            {p.has_dual_billing && !p.already_subscribed && (
              <div
                className="MpProduct-cycleSwitch"
                role="radiogroup"
                aria-label={(this.t('shop.choose_billing') as unknown as string) || 'Escolha o ciclo'}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={this.selectedCycle === 'monthly'}
                  className={this.selectedCycle === 'monthly' ? 'is-active' : ''}
                  onclick={() => {
                    this.selectedCycle = 'monthly';
                    m.redraw();
                  }}
                >
                  {this.t('shop.cycle_monthly') || 'Mensal'}
                  <small>
                    {formatMoney(p.price)}/{this.t('shop.per_month_short') || 'mês'}
                  </small>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={this.selectedCycle === 'yearly'}
                  className={this.selectedCycle === 'yearly' ? 'is-active' : ''}
                  onclick={() => {
                    this.selectedCycle = 'yearly';
                    m.redraw();
                  }}
                >
                  {this.t('shop.cycle_yearly') || 'Anual'}
                  <small>
                    {formatMoney(p.price_yearly)}/{this.t('shop.per_year_short') || 'ano'}
                  </small>
                </button>
              </div>
            )}
            {(p.type === 'physical' || isPool) &&
              !outOfStock &&
              (() => {
                const cap = isPool ? poolAvail : p.stock;
                return (
                  <div className="MpProduct-qty">
                    <button
                      type="button"
                      disabled={this.qty <= 1}
                      onclick={() => {
                        this.qty = Math.max(1, this.qty - 1);
                        m.redraw();
                      }}
                    >
                      <i className="fas fa-minus" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max={cap}
                      value={this.qty}
                      oninput={(e: InputEvent) => {
                        const v = Number((e.target as HTMLInputElement).value) || 1;
                        this.qty = Math.max(1, Math.min(cap, v));
                        m.redraw();
                      }}
                    />
                    <button
                      type="button"
                      disabled={this.qty >= cap}
                      onclick={() => {
                        this.qty = Math.min(cap, this.qty + 1);
                        m.redraw();
                      }}
                    >
                      <i className="fas fa-plus" />
                    </button>
                  </div>
                );
              })()}
            {this.renderBuyButton(p, isRecurring, outOfStock)}
            <WishlistButton productId={p.id} className="MpProduct-wishlistBtn" />
            {app.session.user && (
              <button
                type="button"
                className="MpBtn MpBtn--ghost MpBtn--small MpProduct-reportBtn"
                title={(this.t('report.button') as unknown as string) || 'Denunciar'}
                onclick={() => this.reportProduct(p.id)}
              >
                <i className="fas fa-flag" /> {this.t('report.button')}
              </button>
            )}
          </div>
        </section>

        {/* Composer hint (quando é pacote) */}
        {isComposer && (
          <div className="MpProduct-composerHint">
            <div className="MpProduct-composerHint-text">
              <i className="fab fa-php" />
              <div>
                <strong>{this.t('product.composer_only') || 'Pacote Composer'}</strong>
                <small>{this.t('product.composer_hint') || 'Entregue via composer require - sem download ZIP direto.'}</small>
              </div>
            </div>
            {/* ClickFix: só existe botão de copiar quando o nome do pacote é um
                nome de pacote de verdade — o comando vai para o terminal do
                usuário, e `package_name` é dado de banco (admin/vendedor/import). */}
            {composerRequire(p.package_name) ? (
              <button type="button" className="MpBtn MpBtn--ghost MpBtn--small" onclick={() => this.copy(composerRequire(p.package_name)!)}>
                <code>composer require {p.package_name}</code>
                <i className="fas fa-copy" />
              </button>
            ) : (
              <code className="MpProduct-composerCmd">composer require {p.package_name}</code>
            )}
          </div>
        )}

        {/* Layout 2 colunas */}
        <div className="MpProduct-cols">
          <main className="MpProduct-main">
            {this.renderTabs()}

            {this.tab === 'overview' && this.renderOverview(p)}
            {this.tab === 'readme' && this.renderReadme(p)}
            {this.tab === 'changelog' && this.renderChangelog(p)}
            {this.tab === 'reviews' && this.renderReviews()}
          </main>

          <aside className="MpProduct-sidebar">
            {this.renderInfoCard(p)}
            {this.renderRequirementsCard(p)}
          </aside>
        </div>

        {this.renderRelated()}
      </div>
    );
  }

  renderBuyButton(p: any, isRecurring: boolean, outOfStock: boolean) {
    // Curso já adquirido → vai direto pro player, não pro detalhe do pedido.
    if (p.type === 'course' && p.already_owned && p.course?.id) {
      return (
        <a href={app.route('marketplace.course', { id: p.course.id })} config={m.route.link} className="MpBtn MpBtn--primary MpProduct-buyBtn">
          <i className="fas fa-play" /> {this.t('product.go_to_course') || 'Ir para o curso'}
        </a>
      );
    }

    // Usuário já tem esse produto (assinatura ativa ou one-time já comprado)?
    // O backend devolve o ID exato do pedido/assinatura — linkamos direto
    // pro detalhe pra o cliente acessar a license_key/download/cancelar
    // num clique (em vez de ter que procurar na lista).
    if (p.already_subscribed) {
      // Sub vigente mas com cancelamento agendado — mostra aviso e
      // botão de reativar. POST /my/subscriptions/{id}/reactivate
      // remove o cancel_at_period_end na Stripe e aqui no banco.
      if (p.subscription_cancelling && p.existing_subscription_id) {
        // Formata a data do fim do período em PT-BR — "25 de mai. de 2026"
        // pra ficar curto e claro. Se vier null, fallback pra mensagem genérica.
        const endsAt = p.subscription_period_end
          ? new Date(p.subscription_period_end).toLocaleDateString(undefined, {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
          : null;
        const msg = endsAt
          ? this.t('product.subscription_cancelling_until', { date: endsAt }) || `Assinatura cancelada. Acesso até ${endsAt}.`
          : this.t('product.subscription_cancelling') || 'Assinatura cancelada - acesso até o fim do ciclo.';
        return (
          <div className="MpProduct-cancelling">
            <button
              type="button"
              className="MpBtn MpBtn--primary MpBtn--small MpProduct-cancelling-btn"
              disabled={this.reactivating}
              onclick={() => this.reactivateSubscription(p)}
            >
              <i className={this.reactivating ? 'fas fa-circle-notch fa-spin' : 'fas fa-redo'} />{' '}
              {this.t('product.reactivate_subscription') || 'Reativar assinatura'}
            </button>
            <small className="MpProduct-cancelling-msg">{msg}</small>
          </div>
        );
      }

      // Texto diferenciado: assinatura recorrente VS serviço (sem cobrança
      // dual via Stripe Subs). Tooltip mantém a frase completa.
      const subLabel =
        p.type === 'service' ? this.t('product.service_active') || 'Serviço ativo' : this.t('product.subscription_active') || 'Assinatura ativa';
      const href = p.existing_subscription_id
        ? app.route('marketplace.subscriptions') + '#sub-' + p.existing_subscription_id
        : app.route('marketplace.subscriptions');
      return (
        <a href={href} config={m.route.link} className="MpBtn MpProduct-buyBtn MpProduct-ownedBtn" title={subLabel as unknown as string}>
          <i className="fas fa-check-circle" />
          {subLabel}
        </a>
      );
    }
    // "Já possui" só faz sentido para produtos NÃO-físicos: digital/service
    // são entregues uma vez e ponto. Físico é re-comprável (pode pedir
    // unidades adicionais), então sempre mostra o botão normal de compra.
    // Pool unique_per_buyer também é re-comprável por design — cada
    // compra entrega um arquivo NOVO do pool, então mostramos sempre o
    // botão padrão "Adicionar" mesmo se o user já tem ingresso(s).
    if (p.already_owned && p.type !== 'physical' && !p.unique_per_buyer) {
      // Service one-time (sem subscription) também mostra "Serviço ativo"
      // — é um acesso único concedido e o cliente já tem.
      const ownedLabel = p.type === 'service' ? this.t('product.service_active') || 'Serviço ativo' : this.t('product.already_owned') || 'Já possui';
      const href = p.existing_order_id ? app.route('marketplace.order.detail', { id: p.existing_order_id }) : app.route('marketplace.orders');
      return (
        <a href={href} config={m.route.link} className="MpBtn MpProduct-buyBtn MpProduct-ownedBtn" title={ownedLabel as unknown as string}>
          <i className="fas fa-check-circle" />
          {ownedLabel}
        </a>
      );
    }

    const added = this.justAddedToCart;

    // Depois da janela de confirmação (added), se o item segue no carrinho
    // o botão vira link pra /cart em vez de permitir adicionar de novo —
    // sem isso é fácil duplicar o mesmo item clicando duas vezes.
    if (!added && this.isInCart(p.id)) {
      return (
        <a
          href={app.route('marketplace.cart')}
          config={m.route.link}
          className="MpBtn MpProduct-buyBtn MpProduct-ownedBtn"
          title={(this.t('shop.already_in_cart') as unknown as string) || 'Já no carrinho'}
        >
          <i className="fas fa-check-circle" />
          {this.t('shop.already_in_cart') || 'Já no carrinho'}
        </a>
      );
    }

    return (
      <Button
        className={'MpBtn MpProduct-buyBtn ' + (added ? 'MpBtn--success MpProduct-buyBtn--added' : 'MpBtn--primary')}
        icon={added ? 'fas fa-check' : isRecurring ? 'fas fa-sync-alt' : 'fas fa-cart-plus'}
        disabled={outOfStock || added}
        onclick={() => this.addToCart(p.id)}
      >
        {outOfStock
          ? this.t('shop.out_of_stock')
          : added
            ? this.t('shop.added_to_cart') || 'Adicionado ao carrinho'
            : isRecurring
              ? this.t('product.subscribe') || 'Assinar agora'
              : this.t('product.add_to_cart')}
      </Button>
    );
  }

  renderTabs() {
    const tabs: Array<['overview' | 'reviews' | 'changelog' | 'readme', string, boolean]> = [
      ['overview', (this.t('product.tab_overview') as unknown as string) || 'Overview', true],
    ];
    if (this.product.has_readme) {
      tabs.push(['readme', (this.t('product.tab_readme') as unknown as string) || 'README', true]);
    }
    if (this.product.changelog || this.product.versions_total) {
      tabs.push(['changelog', (this.t('product.tab_changelog') as unknown as string) || 'Changelog', true]);
    }
    tabs.push(['reviews', `${this.t('product.tab_reviews') || 'Avaliações'} (${this.reviewMeta?.total ?? 0})`, true]);

    return (
      <nav className="MpProduct-tabs">
        {tabs.map(([key, label]) => (
          <button
            type="button"
            key={key}
            className={`MpProduct-tab${this.tab === key ? ' is-active' : ''}`}
            onclick={() => {
              this.tab = key;
              m.redraw();
            }}
          >
            {label}
          </button>
        ))}
      </nav>
    );
  }

  renderOverview(p: any) {
    return (
      <div className="MpProduct-section">
        <h2>{this.t('product.tab_overview') || 'Overview'}</h2>
        {p.description ? (
          <div className="MpProduct-prose">
            {p.description.split(/\n{2,}/).map((para: string, i: number) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        ) : (
          <p className="MpProduct-prose helpText">{this.t('product.no_description') || 'Sem descrição disponível.'}</p>
        )}

        {p.features && (
          <div className="MpProduct-section">
            <h2>{this.t('product.features') || 'Recursos'}</h2>
            <pre className="MpProduct-features">{p.features}</pre>
          </div>
        )}

        {this.renderScreenshots(p)}
        {this.renderCourseContents(p)}
      </div>
    );
  }

  renderCourseContents(p: any) {
    const course = p.course;
    if (!course || !Array.isArray(course.lessons) || course.lessons.length === 0) return null;
    const owned = !!p.already_owned;

    return (
      <div className="MpProduct-section MpProduct-course">
        <h2>
          <i className="fas fa-graduation-cap" /> {this.t('product.course_contents') || 'Conteúdo do curso'}
        </h2>
        {course.overview && <p className="MpProduct-prose">{course.overview}</p>}
        <ul className="MpProduct-courseLessons">
          {course.lessons.map((l: any) => (
            <li key={l.id} className={'MpProduct-courseLesson' + (l.is_preview ? ' is-preview' : '')}>
              <i className={'fas fa-' + (l.is_preview || owned ? 'play-circle' : 'lock')} />
              <span>{l.title}</span>
              {l.is_preview && <span className="MpProduct-previewTag">{this.t('product.preview') || 'Prévia'}</span>}
            </li>
          ))}
        </ul>
        {owned && (
          <a href={app.route('marketplace.course', { id: course.id })} config={m.route.link} className="MpBtn MpBtn--primary">
            <i className="fas fa-play" /> {this.t('product.go_to_course') || 'Ir para o curso'}
          </a>
        )}
      </div>
    );
  }

  renderScreenshots(p: any) {
    const shots: string[] = Array.isArray(p.screenshots) ? p.screenshots : [];
    // Pool unique_per_buyer (ingressos, códigos): screenshots não fazem
    // sentido — o "produto" é um arquivo único entregue após a compra.
    // Só mostra a seção se houver screenshots de fato uploadadas.
    if (p.unique_per_buyer && shots.length === 0) return null;
    const MAX_THUMBS = 6;
    const visible = shots.slice(0, MAX_THUMBS);
    const hidden = Math.max(0, shots.length - MAX_THUMBS);

    return (
      <div className="MpProduct-section">
        <h2>{this.t('product.screenshots') || 'Screenshots'}</h2>
        {shots.length === 0 ? (
          <div className="MpProduct-screensEmpty">
            <i className="fas fa-image" />
            <span>{this.t('product.no_screenshots') || 'Sem screenshots'}</span>
          </div>
        ) : (
          <div className="MpProduct-gallery">
            {visible.map((s, i) => {
              const isLast = i === visible.length - 1 && hidden > 0;
              return (
                <button
                  type="button"
                  key={s}
                  className="MpProduct-gallery-item"
                  onclick={(e: Event) => {
                    e.preventDefault();
                    this.openLightbox(i);
                  }}
                >
                  <img src={`/assets/marketplace/${s}`} alt="" loading="lazy" />
                  {isLast && <span className="MpProduct-gallery-more">+{hidden}</span>}
                </button>
              );
            })}
          </div>
        )}
        {this.lightboxIndex !== null && this.renderLightbox(shots)}
      </div>
    );
  }

  openLightbox(index: number) {
    this.lightboxIndex = index;
    document.body.style.overflow = 'hidden';
    m.redraw();
  }

  closeLightbox() {
    this.lightboxIndex = null;
    document.body.style.overflow = '';
    m.redraw();
  }

  moveLightbox(delta: number, total: number) {
    if (this.lightboxIndex === null) return;
    this.lightboxIndex = (this.lightboxIndex + delta + total) % total;
    m.redraw();
  }

  renderLightbox(shots: string[]) {
    const idx = this.lightboxIndex!;
    const src = `/assets/marketplace/${shots[idx]}`;
    return (
      <div
        className="MpLightbox"
        onclick={() => this.closeLightbox()}
        onkeydown={(e: KeyboardEvent) => {
          if (e.key === 'Escape') this.closeLightbox();
          if (e.key === 'ArrowRight') this.moveLightbox(1, shots.length);
          if (e.key === 'ArrowLeft') this.moveLightbox(-1, shots.length);
        }}
        tabindex="0"
        oncreate={(vnode: any) => vnode.dom.focus()}
      >
        <button
          type="button"
          className="MpLightbox-close"
          onclick={(e: Event) => {
            e.stopPropagation();
            this.closeLightbox();
          }}
          title={this.t('product.close') as unknown as string}
        >
          <i className="fas fa-times" />
        </button>
        {shots.length > 1 && (
          <button
            type="button"
            className="MpLightbox-nav MpLightbox-nav--prev"
            onclick={(e: Event) => {
              e.stopPropagation();
              this.moveLightbox(-1, shots.length);
            }}
          >
            <i className="fas fa-chevron-left" />
          </button>
        )}
        <img className="MpLightbox-img" src={src} alt="" onclick={(e: Event) => e.stopPropagation()} />
        {shots.length > 1 && (
          <button
            type="button"
            className="MpLightbox-nav MpLightbox-nav--next"
            onclick={(e: Event) => {
              e.stopPropagation();
              this.moveLightbox(1, shots.length);
            }}
          >
            <i className="fas fa-chevron-right" />
          </button>
        )}
        <div className="MpLightbox-counter">
          {idx + 1} / {shots.length}
        </div>
      </div>
    );
  }

  coursePreviewUrl: string | null | undefined = undefined;
  coursePlaying = false;

  embedUrl(url: string): string {
    const yt = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
    if (yt) return 'https://www.youtube.com/embed/' + yt[1] + '?rel=0';
    const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vm) return 'https://player.vimeo.com/video/' + vm[1];
    return url;
  }

  formatDuration(seconds: number): string {
    if (!seconds || seconds <= 0) return '';
    const h = Math.floor(seconds / 3600);
    const mnt = Math.round((seconds % 3600) / 60);
    if (h > 0) return h + 'h' + (mnt > 0 ? ' ' + mnt + 'm' : '');
    return mnt + 'm';
  }

  renderCourseView(p: any) {
    const course = p.course || {};
    const lessons: any[] = Array.isArray(course.lessons) ? course.lessons : [];
    const isFree = p.price <= 0;
    const owned = !!p.already_owned;
    const hasPreview = lessons.some((l) => l.preview_video_url);

    if (this.coursePreviewUrl === undefined) {
      const firstPreview = lessons.find((l) => l.preview_video_url);
      this.coursePreviewUrl = firstPreview ? firstPreview.preview_video_url : course.intro_video_url || null;
    }
    const duration = this.formatDuration(course.duration_seconds || 0);

    return (
      <div className="MpProduct MpCoursePage">
        {MpNavHelper()}
        <a href={app.route('marketplace.courses_store')} config={m.route.link} className="MpProduct-back">
          <i className="fas fa-chevron-left" /> {this.t('product.back_to_courses') || 'Voltar aos cursos'}
        </a>

        <div className="MpCoursePage-grid">
          {this.renderCoursePlayer(p, course)}

          <div className="MpCoursePage-area MpCoursePage-area--head">
            <h1>{p.name}</h1>
            <div className="MpCoursePage-meta">
              {p.rating > 0 && (
                <span className="MpProduct-rating">
                  {this.renderStars(p.rating)}
                  <strong>{Number(p.rating).toFixed(1)}</strong>
                  {p.reviews_count ? <small>({p.reviews_count})</small> : null}
                </span>
              )}
              <span className="MpCoursePage-metaItem">
                <i className="fas fa-play-circle" /> {this.t('product.lessons_n', { count: course.lesson_count || lessons.length })}
              </span>
              {duration && (
                <span className="MpCoursePage-metaItem">
                  <i className="fas fa-clock" /> {duration}
                </span>
              )}
            </div>
          </div>

          <aside className="MpCoursePage-area MpCoursePage-area--buy">
            <div className="MpCoursePage-buyCard">
              <div className="MpCoursePage-buyTitle">{this.t('product.full_course') || 'Curso completo'}</div>
              <div className="MpCoursePage-buyPrice">{isFree ? this.t('shop.free') || 'Grátis' : formatMoney(this.activePriceFor(p))}</div>

              <div className="MpCoursePage-buyAction">{this.renderBuyButton(p, false, false)}</div>

              <ul className="MpCoursePage-includes">
                <li>
                  <i className="fas fa-play-circle" /> {this.t('product.lessons_n', { count: course.lesson_count || lessons.length })}
                </li>
                {duration && (
                  <li>
                    <i className="fas fa-clock" /> {this.t('product.includes_duration', { duration }) || duration}
                  </li>
                )}
                {hasPreview && (
                  <li>
                    <i className="fas fa-eye" /> {this.t('product.includes_preview') || 'Prévia disponível'}
                  </li>
                )}
                <li>
                  <i className="fas fa-infinity" /> {this.t('product.includes_lifetime') || 'Acesso vitalício'}
                </li>
              </ul>

              <p className="MpCoursePage-guarantee">
                <i className="fas fa-shield-alt" /> {this.t('product.money_back') || 'Garantia de reembolso de 7 dias'}
              </p>
            </div>
          </aside>

          <section className="MpProduct-section MpCoursePage-area MpCoursePage-area--about">
            <h2>{this.t('product.tab_overview') || 'Sobre o curso'}</h2>
            {course.overview_html ? (
              <div className="MpProduct-prose MarketplaceReadme">{m.trust(course.overview_html)}</div>
            ) : p.description ? (
              <div className="MpProduct-prose">
                {p.description.split(/\n{2,}/).map((para: string, i: number) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            ) : (
              <p className="MpProduct-prose helpText">{this.t('product.no_description') || 'Sem descrição.'}</p>
            )}
          </section>

          <section className="MpProduct-section MpCoursePage-area MpCoursePage-area--curric">
            <h2>{this.t('product.course_curriculum') || 'Conteúdo do curso'}</h2>
            <p className="helpText">{this.t('product.course_curriculum_hint', { count: course.lesson_count || lessons.length })}</p>
            <ol className="MpCoursePage-curriculum">
              {lessons.map((l, i) => {
                const playable = !!l.preview_video_url;
                return (
                  <li
                    key={l.id}
                    className={'MpCoursePage-lesson' + (playable ? ' is-playable' : '')}
                    onclick={
                      playable
                        ? () => {
                            this.coursePreviewUrl = l.preview_video_url;
                            this.coursePlaying = true;
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }
                        : undefined
                    }
                  >
                    <span className="MpCoursePage-lessonNum">{i + 1}</span>
                    <span className="MpCoursePage-lessonTitle">{l.title}</span>
                    {l.duration_seconds > 0 && <span className="MpCoursePage-lessonDur">{this.formatDuration(l.duration_seconds)}</span>}
                    {l.is_preview ? (
                      <span className="MpChip MpChip--sub">{this.t('product.preview') || 'Prévia'}</span>
                    ) : (
                      <i className={'fas ' + (owned ? 'fa-play-circle' : 'fa-lock') + ' MpCoursePage-lessonIcon'} />
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <div className="MpCoursePage-area MpCoursePage-area--reviews">{this.renderReviews()}</div>
        </div>
      </div>
    );
  }

  renderCoursePlayer(p: any, course: any) {
    const cover = p.image ? mpImage(p.image, 'lg') : course.image ? { src: course.image } : null;
    const hasVideo = !!this.coursePreviewUrl;
    return (
      <div className="MpCoursePage-area MpCoursePage-area--player">
        <div className="MpCoursePage-player">
          {this.coursePlaying && hasVideo ? (
            <iframe
              src={this.embedUrl(this.coursePreviewUrl as string)}
              allow="autoplay; fullscreen; picture-in-picture"
              allowfullscreen
              frameborder="0"
            />
          ) : cover ? (
            <div className="MpCoursePage-cover">
              <img {...cover} alt={p.name} />
              {hasVideo && (
                <button
                  type="button"
                  className="MpCoursePage-coverPlay"
                  onclick={() => (this.coursePlaying = true)}
                  aria-label={this.t('product.play') as unknown as string}
                >
                  <i className="fas fa-play" />
                </button>
              )}
            </div>
          ) : hasVideo ? (
            <iframe
              src={this.embedUrl(this.coursePreviewUrl as string)}
              allow="autoplay; fullscreen; picture-in-picture"
              allowfullscreen
              frameborder="0"
            />
          ) : (
            <div className="MpCoursePage-playerEmpty">
              <i className="fas fa-graduation-cap" />
            </div>
          )}
        </div>
      </div>
    );
  }

  loadChangelogVersions(offset: number) {
    this.clLoading = true;
    this.clLoaded = true;
    m.redraw();
    api('GET', `/marketplace/products/${this.product.id}/versions-public?offset=${offset}&limit=${this.clLimit}`)
      .then((r: any) => {
        this.clVersions = r?.data ?? [];
        this.clTotal = r?.total ?? 0;
        this.clOffset = r?.offset ?? offset;
      })
      .catch(() => {
        this.clVersions = [];
      })
      .finally(() => {
        this.clLoading = false;
        m.redraw();
      });
  }

  renderChangelog(p: any) {
    const hasHistory = (p.versions_total ?? 0) > 0;

    if (hasHistory) {
      if (!this.clLoaded) this.loadChangelogVersions(0);
      const page = Math.floor(this.clOffset / this.clLimit) + 1;
      const pages = Math.max(1, Math.ceil((this.clTotal || 0) / this.clLimit));
      return (
        <div className="MpProduct-section">
          <h2>{this.t('product.tab_changelog') || 'Changelog'}</h2>
          {this.clLoading ? (
            <p className="MpProduct-prose helpText">{this.t('product.loading') || 'Carregando...'}</p>
          ) : (
            <>
              <ol className="MpProduct-releases">
                {this.clVersions.map((v) => (
                  <li key={v.version} className="MpProduct-release">
                    <div className="MpProduct-releaseHead">
                      <code className="MpProduct-releaseVer">{v.version}</code>
                      {v.source === 'github' && (
                        <span className="MpChip MpChip--ot">
                          <i className="fab fa-github" />
                        </span>
                      )}
                      {v.released_at && <span className="MpProduct-releaseDate">{this.formatReleaseDate(v.released_at)}</span>}
                    </div>
                    {v.changelog_html ? (
                      <div className="MpProduct-prose MarketplaceReadme">{m.trust(v.changelog_html)}</div>
                    ) : (
                      <p className="MpProduct-prose helpText">{this.t('product.no_changelog') || 'Sem notas.'}</p>
                    )}
                  </li>
                ))}
              </ol>
              {pages > 1 && (
                <div className="MpProduct-releasePager">
                  <button
                    type="button"
                    className="MpBtn MpBtn--outline MpBtn--small"
                    disabled={this.clOffset <= 0 || this.clLoading}
                    onclick={() => this.loadChangelogVersions(Math.max(0, this.clOffset - this.clLimit))}
                  >
                    <i className="fas fa-chevron-left" /> {this.t('product.prev') || 'Anterior'}
                  </button>
                  <span className="MpProduct-releasePage">
                    {page} / {pages}
                  </span>
                  <button
                    type="button"
                    className="MpBtn MpBtn--outline MpBtn--small"
                    disabled={this.clOffset + this.clLimit >= this.clTotal || this.clLoading}
                    onclick={() => this.loadChangelogVersions(this.clOffset + this.clLimit)}
                  >
                    {this.t('product.next') || 'Próxima'} <i className="fas fa-chevron-right" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      );
    }

    return (
      <div className="MpProduct-section">
        <h2>{this.t('product.tab_changelog') || 'Changelog'}</h2>
        {p.changelog_html ? (
          <div className="MpProduct-prose MarketplaceReadme">{m.trust(p.changelog_html)}</div>
        ) : p.changelog ? (
          <pre className="MpProduct-features">{p.changelog}</pre>
        ) : (
          <p className="MpProduct-prose helpText">{this.t('product.no_changelog') || 'Sem histórico.'}</p>
        )}
      </div>
    );
  }

  formatReleaseDate(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  }

  renderReadme(p: any) {
    if (!this.readmeLoaded && !this.readmeLoading) {
      this.readmeLoading = true;
      api('GET', `/marketplace/products/${p.id}/readme`)
        .then((r: any) => {
          this.readmeHtml = r?.data?.html ?? null;
        })
        .catch(() => {
          this.readmeHtml = null;
        })
        .finally(() => {
          this.readmeLoading = false;
          this.readmeLoaded = true;
          m.redraw();
        });
    }

    return (
      <div className="MpProduct-section">
        <h2>{this.t('product.tab_readme') || 'README'}</h2>
        {this.readmeLoading ? (
          <p className="MpProduct-prose helpText">{this.t('product.loading') || 'Carregando...'}</p>
        ) : this.readmeHtml ? (
          <div className="MarketplaceReadme">{m.trust(this.readmeHtml)}</div>
        ) : (
          <p className="MpProduct-prose helpText">{this.t('product.readme_empty') || 'Sem README.'}</p>
        )}
      </div>
    );
  }

  renderReviews() {
    return (
      <div className="MpProduct-section">
        <h2>
          {this.t('product.reviews_title') || 'Avaliações'}
          <small> ({this.reviewMeta.total})</small>
        </h2>
        {app.session.user && this.renderReviewForm()}
        {this.reviews.length === 0 ? (
          <p className="MpProduct-prose helpText">{this.t('product.no_reviews') || 'Ainda sem avaliações.'}</p>
        ) : (
          <ul className="MpProduct-reviews">
            {this.reviews.map((r) => (
              <li key={r.id} className="MpProduct-review">
                <div className="MpProduct-reviewAvatar">
                  {r.avatar_url ? <img src={r.avatar_url} alt="" loading="lazy" /> : r.user_name.charAt(0).toUpperCase()}
                </div>
                <div className="MpProduct-reviewBody">
                  <div className="MpProduct-reviewHead">
                    <strong>{r.user_name}</strong>
                    {this.renderStars(r.rating)}
                    <span>{this.formatDate(r.created_at)}</span>
                  </div>
                  {r.comment && <p>{r.comment}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  loadRelated(id: number) {
    this.relatedLoaded = false;
    api('GET', `/marketplace/products/${id}/related`)
      .then((r: any) => {
        this.related = Array.isArray(r?.data) ? r.data : [];
      })
      .catch(() => {
        this.related = [];
      })
      .finally(() => {
        this.relatedLoaded = true;
        m.redraw();
      });
  }

  /**
   * Seção "Você também pode gostar". Enquanto a recomendação não volta, a
   * seção fica reservada com o mesmo card em skeleton: ela é buscada DEPOIS do
   * produto, e sem isso nascia pronta no fim do carregamento, empurrando a
   * página. Sem recomendação nenhuma, some (não há seção no conteúdo real).
   */
  renderRelated() {
    if (!this.relatedLoaded) {
      return (
        <section className="MpProduct-related MpSkel-mirror" aria-hidden="true">
          <div className="MpSkel MpSkel--title MpSkel--w-30" />
          <div className="MpRelated-grid">
            {[0, 1, 2, 3].map((i) => (
              <div className="MpRelated-card" key={String(i)}>
                <div className="MpRelated-thumb">
                  <div className="MpSkel MpSkel--fill" />
                </div>
                <div className="MpRelated-body">
                  <div className="MpSkel MpSkel--line MpSkel--w-70" />
                  <div className="MpSkel MpSkel--line MpSkel--w-40" />
                  <div className="MpRelated-foot">
                    <div className="MpSkel MpSkel--line MpSkel--tx-sm" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      );
    }
    if (this.related.length === 0) return null;
    return (
      <section className="MpProduct-related">
        <h2>{this.t('product.related_title') || 'Você também pode gostar'}</h2>
        <div className="MpRelated-grid">{this.related.map((r) => this.renderRelatedCard(r))}</div>
      </section>
    );
  }

  renderRelatedCard(r: any) {
    const href = this.canonicalUrl(r) || app.route('marketplace.product', { id: r.id });
    const color = this.colorFor(r.name);
    const price = r.on_sale && r.sale_price != null ? r.sale_price : r.price;
    return (
      <a key={r.id} href={href} config={m.route.link} className="MpRelated-card">
        <div className="MpRelated-thumb" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}>
          {r.image ? <img {...mpImage(r.image)} alt={r.name} loading="lazy" /> : <i className={this.iconFor(r)} />}
        </div>
        <div className="MpRelated-body">
          <div className="MpRelated-name" title={r.name}>
            {r.name}
          </div>
          {r.category && <div className="MpRelated-cat">{r.category.name}</div>}
          <div className="MpRelated-foot">
            <span className="MpRelated-price">{r.is_open_source ? this.t('shop.free') || 'Grátis' : formatMoney(price)}</span>
            {r.rating > 0 && (
              <span className="MpRelated-rating">
                <i className="fas fa-star" /> {Number(r.rating).toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </a>
    );
  }

  renderInfoCard(p: any) {
    const items: Array<{ icon: string; label: string; value: any }> = [];

    if (p.package_name) {
      items.push({ icon: 'fab fa-php', label: 'Package', value: <code>{p.package_name}</code> });
    }
    if (p.version) {
      items.push({ icon: 'fas fa-code-branch', label: this.t('product.version') as unknown as string, value: <strong>{p.version}</strong> });
    }
    if (p.version_updated_at) {
      items.push({
        icon: 'fas fa-calendar-alt',
        label: this.t('product.version_updated_at') as unknown as string,
        value: this.formatDate(p.version_updated_at),
      });
    }
    items.push({
      icon: 'fas fa-receipt',
      label: (this.t('discover.billing') as unknown as string) || 'Cobrança',
      value: this.billingLabel(p),
    });
    if (p.reviews_count > 0 || p.rating > 0) {
      items.push({
        icon: 'fas fa-star',
        label: (this.t('product.rating') as unknown as string) || 'Avaliação',
        value: (
          <span className="MpProduct-infoRating">
            <strong>{Number(p.rating).toFixed(1)}</strong> ({p.reviews_count})
          </span>
        ),
      });
    }
    if (p.type === 'physical') {
      items.push({
        icon: 'fas fa-boxes',
        label: (this.t('product.stock') as unknown as string) || 'Estoque',
        value: p.stock > 0 ? `${p.stock} ${this.t('product.units') || 'unidades'}` : this.t('shop.out_of_stock'),
      });
    }

    return (
      <div className="MpProduct-card">
        <h3>{this.t('product.info') || 'Informações'}</h3>
        <div className="MpProduct-infoList">
          {items.map((it, i) => (
            <div className="MpProduct-infoRow" key={i}>
              <div className="MpProduct-infoIcon">
                <i className={it.icon} />
              </div>
              <div className="MpProduct-infoContent">
                <span className="MpProduct-infoLabel">{it.label}</span>
                <span className="MpProduct-infoValue">{it.value}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  renderRequirementsCard(p: any) {
    const reqs: string[] = [];
    if (p.requires_flarum) reqs.push(`Flarum ${p.requires_flarum}`);
    if (p.requires_php) reqs.push(`PHP ${p.requires_php}`);
    if (reqs.length === 0 && p.package_name) {
      reqs.push('Flarum 2.0+', 'PHP 8.1+');
    }
    if (reqs.length === 0) return null;

    return (
      <div className="MpProduct-card">
        <h3>{this.t('product.requirements') || 'Requisitos'}</h3>
        <ul className="MpProduct-reqList">
          {reqs.map((r, i) => (
            <li key={i}>
              <i className="fas fa-check-circle" />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  renderReviewForm() {
    return (
      <form
        className="MpProduct-reviewForm"
        onsubmit={(e: Event) => {
          e.preventDefault();
          this.submitReview();
        }}
      >
        <h3>{this.t('product.write_review')}</h3>
        <label>{this.t('product.your_rating')}</label>
        <div className="MpProduct-reviewFormStars">
          {[1, 2, 3, 4, 5].map((n) => (
            <i
              key={n}
              className={`fas fa-star ${this.myRating >= n ? 'active' : ''}`}
              onclick={() => {
                this.myRating = n;
                m.redraw();
              }}
            />
          ))}
        </div>
        <textarea
          rows="3"
          placeholder={this.t('product.comment_placeholder') as unknown as string}
          value={this.myComment}
          oninput={(e: InputEvent) => {
            this.myComment = (e.target as HTMLTextAreaElement).value;
            m.redraw();
          }}
        />
        <Button type="submit" className="MpBtn MpBtn--primary" loading={this.submittingReview}>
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
      <span className="MpProduct-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={`fas fa-star ${rating >= n - 0.25 ? 'active' : ''}`} />
        ))}
      </span>
    );
  }

  async copy(text: string) {
    const ok = await copyCommand(text);
    app.alerts.show(
      { type: ok ? 'success' : 'error' },
      ok ? this.t('packages.copied') || 'Copiado' : this.t('packages.copy_refused') || 'Nada foi copiado: o comando não parece seguro.'
    );
  }
}
