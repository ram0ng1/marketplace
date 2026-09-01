import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { takePreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type Stats = {
  // null = ainda carregando aquela seção (mostra um traço no card até chegar,
  // em vez de esperar TODAS as chamadas terminarem juntas).
  orders_count: number | null;
  products_count: number | null;
  downloads_count: number | null;
  packages_count: number | null;
  courses_count: number | null;
  subscriptions_count: number | null;
  subscriptions_active: number | null;
  refund_requests_count: number | null;
  refund_requests_pending: number;
  last_order_total?: number | null;
  last_order_date?: string | null;
  last_order_reference?: string | null;
};

/**
 * Hub unificado "Minha conta do marketplace": mostra um dashboard com as
 * 4 áreas (Pedidos, Downloads, Pacotes, Assinaturas) + atalhos. Existe
 * para a nav não precisar listar 4 itens separados — o SessionDropdown
 * aponta apenas para aqui e o usuário navega a partir desta página.
 */
export default class MyMarketplacePage extends Page {
  stats: Stats = {
    orders_count: null,
    products_count: null,
    downloads_count: null,
    packages_count: null,
    courses_count: null,
    subscriptions_count: null,
    subscriptions_active: null,
    refund_requests_count: null,
    refund_requests_pending: 0,
  };
  loading = true;
  /**
   * Mapa por seção do hub — recebe `true` quando aquele endpoint falhou
   * no último `load()`. O render usa pra exibir um badge "Falha ao carregar"
   * sobre o card afetado, em vez de mostrar "0" como se estivesse vazio.
   */
  sectionErrors: Record<'orders' | 'downloads' | 'packages' | 'subscriptions' | 'refunds', boolean> = {
    orders: false,
    downloads: false,
    packages: false,
    subscriptions: false,
    refunds: false,
  };
  private _loadStarted = false;
  /** Contadores vieram prontos do boot: refetch imediato seria round-trip puro. */
  private preloaded = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.account.title')));
    if (!loginGuard()) return;
    // Marca ANTES de carregar: sem isso o gate de `view()` dispara um 2º
    // load idêntico no 1º render (dois requests para a mesma tela).
    this._loadStarted = true;
    // Preload server-side (PreloadPageData) → números no 1º paint, sem o
    // flash de "-". Popula ANTES do load async, que nem chega a rodar quando
    // o boot já trouxe os contadores.
    this.applyPreload();
    this.load();
  }

  /**
   * Lê os contadores embutidos no boot de forma SÍNCRONA, antes do 1º render.
   * Se existirem, o hub já pinta os valores reais e nunca mostra "-". Ausente
   * (navegação SPA, falha no servidor) → segue só com o load async.
   */
  private applyPreload() {
    const pre = takePreload<{ data?: Record<string, unknown> }>('account_stats');
    if (pre?.data) {
      this.stats = this.mapStats(pre.data);
      this.loading = false;
      this.preloaded = true;
    }
  }

  private mapStats(d: any): Stats {
    return {
      orders_count: d.orders_count ?? 0,
      products_count: d.products_count ?? 0,
      downloads_count: d.downloads_count ?? 0,
      packages_count: d.packages_count ?? 0,
      courses_count: d.courses_count ?? 0,
      subscriptions_count: d.subscriptions_count ?? 0,
      subscriptions_active: d.subscriptions_active ?? 0,
      refund_requests_count: d.refund_requests_count ?? 0,
      refund_requests_pending: d.refund_requests_pending ?? 0,
      last_order_total: d.last_order_total ?? null,
      last_order_date: d.last_order_date ?? null,
      last_order_reference: d.last_order_reference ?? null,
    };
  }

  async load() {
    // O preload trouxe exatamente o que /my/stats devolveria (mesmo controller,
    // mesmo ator) — buscar de novo agora seria só round-trip.
    if (this.preloaded) {
      this.preloaded = false;
      return;
    }
    // Sem preload (orders_count ainda null), mostra o loading normal.
    const hasData = this.stats.orders_count !== null;
    this.loading = !hasData;
    this.sectionErrors = { orders: false, downloads: false, packages: false, subscriptions: false, refunds: false };
    m.redraw();
    try {
      // UMA requisição com COUNT(*) no servidor — antes eram 6 chamadas,
      // cada uma baixando a lista inteira só pra contar (lento).
      const r = await api('GET', '/marketplace/my/stats');
      const d = r.data ?? {};
      this.stats = this.mapStats(d);
    } catch (e) {
      const msg = app.translator.trans('ramon-marketplace.forum.account.partial_load_error') as unknown as string;
      app.alerts.show({ type: 'error', dismissible: true } as any, msg || 'Não foi possível carregar o painel. Tente recarregar a página.');
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.account.' + k, vars);
  }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    });
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    // Dispara load() quando usuário loga via modal sem reload de página
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    return (
      <div className="MpAccount">
        {MpNavHelper()}
        <header className="MpAccount-header">
          <div className="MpAccount-headerTitle">
            <h1>{this.t('title') || 'Minha conta do marketplace'}</h1>
            <span className="MpAccount-count">{app.session.user?.displayName() ?? ''}</span>
          </div>
        </header>

        <section className="MpAccount-section">
          <div className="MpAccount-grid">
            {!!app.forum.attribute('marketplace_sellers_enabled') &&
              !!app.session.user?.attribute('marketplaceSellerActive') &&
              this.renderCard({
                icon: 'fas fa-box-open',
                color: '#0d9488',
                title: this.t('products_title') || 'Meus produtos',
                desc: this.t('products_desc') || 'Gerencie os produtos que você vende.',
                value: this.stats.products_count,
                valueLabel: this.t('products_label') || 'produtos',
                href: app.route('marketplace.my_products'),
                errored: false,
              })}

            {this.renderCard({
              icon: 'fas fa-receipt',
              color: '#3f88f6',
              title: this.t('orders_title') || 'Meus pedidos',
              desc: this.t('orders_desc') || 'Veja o histórico de todas as compras e status.',
              value: this.stats.orders_count,
              valueLabel: this.t('orders_label') || 'pedidos',
              href: app.route('marketplace.orders'),
              errored: this.sectionErrors.orders,
            })}

            {this.renderCard({
              icon: 'fas fa-cloud-download-alt',
              color: '#22c55e',
              title: this.t('downloads_title') || 'Meus downloads',
              desc: this.t('downloads_desc') || 'Baixe seus arquivos digitais comprados.',
              value: this.stats.downloads_count,
              valueLabel: this.t('downloads_label') || 'itens',
              href: app.route('marketplace.downloads'),
              errored: this.sectionErrors.downloads,
            })}

            {!!app.forum.attribute('marketplace_course_enabled') &&
              this.renderCard({
                icon: 'fas fa-graduation-cap',
                color: '#0ea5e9',
                title: this.t('courses_title') || 'Meus cursos',
                desc: this.t('courses_desc') || 'Acesse os cursos que você comprou.',
                value: this.stats.courses_count,
                valueLabel: this.t('courses_label') || 'cursos',
                href: app.route('marketplace.my_courses'),
                errored: false,
              })}

            {!!app.forum.attribute('marketplace_composer_enabled') &&
              this.renderCard({
                icon: 'fab fa-php',
                color: '#8b5cf6',
                title: this.t('packages_title') || 'Pacotes Composer',
                desc: this.t('packages_desc') || 'Credenciais e pacotes prontos para composer require.',
                value: this.stats.packages_count,
                valueLabel: this.t('packages_label') || 'pacotes',
                href: app.route('marketplace.packages'),
                errored: this.sectionErrors.packages,
              })}

            {this.renderCard({
              icon: 'fas fa-sync-alt',
              color: '#e7672e',
              title: this.t('subs_title') || 'Assinaturas',
              desc: this.t('subs_desc') || 'Gerencie suas assinaturas ativas.',
              value: this.stats.subscriptions_active,
              valueLabel: this.t('subs_label') || 'ativas',
              href: app.route('marketplace.subscriptions'),
              hint:
                (this.stats.subscriptions_count ?? 0) > (this.stats.subscriptions_active ?? 0)
                  ? (this.stats.subscriptions_count ?? 0) -
                    (this.stats.subscriptions_active ?? 0) +
                    ' ' +
                    (this.t('subs_hint_cancelled') || 'canceladas')
                  : undefined,
              errored: this.sectionErrors.subscriptions,
            })}

            {!!app.forum.attribute('marketplace_refund_requests_enabled') &&
              this.renderCard({
                icon: 'fas fa-undo-alt',
                color: '#ef4444',
                title: this.t('refunds_title') || 'Reembolsos',
                desc: this.t('refunds_desc') || 'Acompanhe suas solicitações de reembolso.',
                value: this.stats.refund_requests_count,
                valueLabel: this.t('refunds_label') || 'solicitações',
                href: app.route('marketplace.refund_requests'),
                hint:
                  this.stats.refund_requests_pending > 0
                    ? this.stats.refund_requests_pending + ' ' + (this.t('refunds_hint_pending') || 'em análise')
                    : undefined,
                errored: this.sectionErrors.refunds,
              })}
          </div>

          <div className="MpAccount-shortcuts">
            <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
              <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
            </a>
            {!!app.forum.attribute('marketplace_course_enabled') && (
              <a href={app.route('marketplace.courses_store')} config={m.route.link} className="MpBtn MpBtn--outline">
                <i className="fas fa-graduation-cap" /> {this.t('go_courses') || 'Cursos'}
              </a>
            )}
            <a href={app.route('marketplace.wishlist')} config={m.route.link} className="MpBtn MpBtn--outline">
              <i className="fas fa-heart" /> {this.t('go_wishlist') || 'Lista de desejos'}
            </a>
            {/* Mensagens é uma superfície do multivendedor (fala vendedor↔comprador);
                só aparece quando marketplace_sellers_enabled está ligado — igual à
                entrada do nav (index.tsx) e ao kill-switch de vendedor. */}
            {!!app.forum.attribute('marketplace_sellers_enabled') && (
              <a href={app.route('marketplace.messages')} config={m.route.link} className="MpBtn MpBtn--outline">
                <i className="fas fa-comments" /> {app.translator.trans('ramon-marketplace.forum.messages.title')}
              </a>
            )}
            <a href={app.route('marketplace.cart')} config={m.route.link} className="MpBtn MpBtn--outline">
              <i className="fas fa-shopping-cart" /> {this.t('go_cart') || 'Carrinho'}
            </a>
          </div>
        </section>
      </div>
    );
  }

  renderCard(cfg: {
    icon: string;
    color: string;
    title: any;
    desc: any;
    value: number | null;
    valueLabel: any;
    href: string;
    hint?: string;
    errored?: boolean;
  }) {
    return (
      <a href={cfg.href} config={m.route.link} className={'MpAccount-card' + (cfg.errored ? ' is-errored' : '')}>
        <div className="MpAccount-cardIcon" style={{ '--mp-icon-bg': cfg.color + '1f', '--mp-icon-fg': cfg.color } as any}>
          <i className={cfg.icon} />
        </div>
        <div className="MpAccount-cardBody">
          <h3 className="MpAccount-cardTitle">{cfg.title}</h3>
          <p className="MpAccount-cardDesc">{cfg.desc}</p>
          {cfg.errored && (
            <span
              className="MpAccount-cardError"
              title={
                String(app.translator.trans('ramon-marketplace.forum.account.section_load_failed') as unknown as string) ||
                'Falha ao carregar esta seção'
              }
            >
              <i className="fas fa-exclamation-triangle" />{' '}
              {(app.translator.trans('ramon-marketplace.forum.account.section_load_failed') as unknown as string) || 'Falha ao carregar'}
            </span>
          )}
        </div>
        <div className="MpAccount-cardStat">
          <strong>{cfg.errored || cfg.value === null || cfg.value === undefined ? '-' : cfg.value}</strong>
          <small>{cfg.valueLabel}</small>
          {cfg.hint && <em>{cfg.hint}</em>}
        </div>
        <i className="fas fa-chevron-right MpAccount-cardArrow" />
      </a>
    );
  }
}
