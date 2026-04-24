import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';

export default class MyOrdersPage extends Page {
  orders: any[] = [];
  loading = true;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplaceOrdersPage';
    if (!app.session.user) {
      m.route.set('/');
      return;
    }
    api('GET', '/marketplace/my/orders').then((r) => {
      this.orders = r.data ?? [];
      this.loading = false;
      m.redraw();
    });
  }

  t(k: string) { return app.translator.trans('ramon-marketplace.forum.' + k); }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  }

  view() {
    return (
      <div className="container MarketplaceOrders">
        <header className="MarketplaceOrders-header">
          <h1>{this.t('my_orders.title')}</h1>
          <p>{this.t('my_orders.subtitle') || 'Seu histórico de compras'}</p>
        </header>

        {this.loading ? (
          <LoadingIndicator />
        ) : this.orders.length === 0 ? (
          <div className="MarketplaceOrders-empty">
            <i className="fas fa-receipt" />
            <p>{this.t('my_orders.empty')}</p>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="Button Button--primary">
              <i className="fas fa-store" /> {this.t('cart.go_shop')}
            </a>
          </div>
        ) : (
          <ul className="MarketplaceOrders-list">
            {this.orders.map((o) => (
              <a
                key={o.id}
                href={app.route('marketplace.order.detail', { id: o.id })}
                config={m.route.link}
                className="MarketplaceOrderRow"
              >
                <div className="MarketplaceOrderRow-icon">
                  <i className="fas fa-receipt" />
                </div>
                <div className="MarketplaceOrderRow-info">
                  <span className="MarketplaceOrderRow-ref">{o.reference}</span>
                  <span className="MarketplaceOrderRow-date" title={new Date(o.created_at).toLocaleString()}>
                    {this.formatDate(o.created_at)} · {o.items_count ?? (o.items?.length ?? 0)} {this.t('my_orders.items_short') || 'itens'}
                  </span>
                </div>
                <div className="MarketplaceOrderRow-badges">
                  <span className={`MarketplaceBadge MarketplaceBadge--${o.status.toLowerCase()}`}>{o.status}</span>
                  <span className={`MarketplaceBadge MarketplaceBadge--${o.payment_status}`}>{o.payment_status}</span>
                </div>
                <div className="MarketplaceOrderRow-total">{formatMoney(o.total)}</div>
                <i className="fas fa-chevron-right MarketplaceOrderRow-arrow" />
              </a>
            ))}
          </ul>
        )}
      </div>
    );
  }
}
