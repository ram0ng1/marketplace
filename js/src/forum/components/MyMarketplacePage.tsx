import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type Stats = {
  orders_count: number;
  downloads_count: number;
  packages_count: number;
  subscriptions_count: number;
  subscriptions_active: number;
  refund_requests_count: number;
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
    orders_count: 0,
    downloads_count: 0,
    packages_count: 0,
    subscriptions_count: 0,
    subscriptions_active: 0,
    refund_requests_count: 0,
    refund_requests_pending: 0,
  };
  loading = true;
  private _loadStarted = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.account.title')));
    if (!loginGuard()) return;
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const refundsEnabled = !!app.forum.attribute('marketplace_refund_requests_enabled');
      const [orders, downloads, packages, subs, refunds] = await Promise.all([
        api('GET', '/marketplace/my/orders').catch(() => ({ data: [] })),
        api('GET', '/marketplace/my/downloads').catch(() => ({ data: [] })),
        api('GET', '/marketplace/my/packages').catch(() => ({ data: [] })),
        api('GET', '/marketplace/my/subscriptions').catch(() => ({ data: [] })),
        refundsEnabled
          ? api('GET', '/marketplace/my/refund-requests').catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] }),
      ]);

      const orderList = orders.data ?? [];
      const active = (subs.data ?? []).filter((s: any) =>
        ['active', 'trialing', 'past_due'].includes(s.status)
      );
      const refundList = refunds.data ?? [];

      this.stats = {
        orders_count:            orderList.length,
        downloads_count:         (downloads.data ?? []).length,
        packages_count:          (packages.data ?? []).length,
        subscriptions_count:     (subs.data ?? []).length,
        subscriptions_active:    active.length,
        refund_requests_count:   refundList.length,
        refund_requests_pending: refundList.filter((r: any) => r.status === 'pending').length,
        last_order_total:        orderList[0]?.total ?? null,
        last_order_date:         orderList[0]?.created_at ?? null,
        last_order_reference:    orderList[0]?.reference ?? null,
      };
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.account.' + k, vars);
  }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'short', year: 'numeric',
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
            <span className="MpAccount-count">
              {app.session.user?.displayName() ?? ''}
            </span>
          </div>
        </header>

        <section className="MpAccount-section">
          <div className="MpAccount-grid">
            {this.renderCard({
              icon: 'fas fa-receipt',
              color: '#3f88f6',
              title: this.t('orders_title') || 'Meus pedidos',
              desc: this.t('orders_desc') || 'Veja o histórico de todas as compras e status.',
              value: this.stats.orders_count,
              valueLabel: this.t('orders_label') || 'pedidos',
              href: app.route('marketplace.orders'),
            })}

            {this.renderCard({
              icon: 'fas fa-cloud-download-alt',
              color: '#22c55e',
              title: this.t('downloads_title') || 'Meus downloads',
              desc: this.t('downloads_desc') || 'Baixe seus arquivos digitais comprados.',
              value: this.stats.downloads_count,
              valueLabel: this.t('downloads_label') || 'itens',
              href: app.route('marketplace.downloads'),
            })}

            {!!app.forum.attribute('marketplace_composer_enabled') && this.renderCard({
              icon: 'fab fa-php',
              color: '#8b5cf6',
              title: this.t('packages_title') || 'Pacotes Composer',
              desc: this.t('packages_desc') || 'Credenciais e pacotes prontos para composer require.',
              value: this.stats.packages_count,
              valueLabel: this.t('packages_label') || 'pacotes',
              href: app.route('marketplace.packages'),
            })}

            {this.renderCard({
              icon: 'fas fa-sync-alt',
              color: '#e7672e',
              title: this.t('subs_title') || 'Assinaturas',
              desc: this.t('subs_desc') || 'Gerencie suas assinaturas ativas.',
              value: this.stats.subscriptions_active,
              valueLabel: this.t('subs_label') || 'ativas',
              href: app.route('marketplace.subscriptions'),
              hint: this.stats.subscriptions_count > this.stats.subscriptions_active
                ? ((this.stats.subscriptions_count - this.stats.subscriptions_active) + ' ' + (this.t('subs_hint_cancelled') || 'canceladas'))
                : undefined,
            })}

            {!!app.forum.attribute('marketplace_refund_requests_enabled') && this.renderCard({
              icon: 'fas fa-undo-alt',
              color: '#ef4444',
              title: this.t('refunds_title') || 'Reembolsos',
              desc: this.t('refunds_desc') || 'Acompanhe suas solicitações de reembolso.',
              value: this.stats.refund_requests_count,
              valueLabel: this.t('refunds_label') || 'solicitações',
              href: app.route('marketplace.refund_requests'),
              hint: this.stats.refund_requests_pending > 0
                ? (this.stats.refund_requests_pending + ' ' + (this.t('refunds_hint_pending') || 'em análise'))
                : undefined,
            })}
          </div>

          <div className="MpAccount-shortcuts">
            <a
              href={app.route('marketplace.shop')}
              config={m.route.link}
              className="MpBtn MpBtn--primary"
            >
              <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
            </a>
            <a
              href={app.route('marketplace.cart')}
              config={m.route.link}
              className="MpBtn MpBtn--outline"
            >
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
    value: number;
    valueLabel: any;
    href: string;
    hint?: string;
  }) {
    return (
      <a
        href={cfg.href}
        config={m.route.link}
        className="MpAccount-card"
      >
        <div
          className="MpAccount-cardIcon"
          style={{ '--mp-icon-bg': cfg.color + '1f', '--mp-icon-fg': cfg.color } as any}
        >
          <i className={cfg.icon} />
        </div>
        <div className="MpAccount-cardBody">
          <h3 className="MpAccount-cardTitle">{cfg.title}</h3>
          <p className="MpAccount-cardDesc">{cfg.desc}</p>
        </div>
        <div className="MpAccount-cardStat">
          <strong>{this.loading ? '—' : cfg.value}</strong>
          <small>{cfg.valueLabel}</small>
          {cfg.hint && <em>{cfg.hint}</em>}
        </div>
        <i className="fas fa-chevron-right MpAccount-cardArrow" />
      </a>
    );
  }
}
