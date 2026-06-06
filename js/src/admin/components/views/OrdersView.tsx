import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';
import RefundRequestsView from './RefundRequestsView';

declare const m: any;

export default class OrdersView {
  orders: any[] = [];
  loading = true;
  search = '';
  status = '';
  paymentStatus = '';
  // Sub-tab: "Pedidos" (lista) + "Reembolsos" (fila de pendentes).
  // Padrão: PackagesView/Licenças.
  subTab: 'orders' | 'refunds' = 'orders';
  refundsBadge = 0;
  private searchTimer: any = null;

  oninit() {
    const sub = m.route.param('sub');
    if (sub === 'refunds') this.subTab = 'refunds';
    if (this.subTab === 'orders') this.load();
    this.loadRefundsBadge();
  }

  async loadRefundsBadge() {
    if (!app.forum.attribute('marketplace_refund_requests_enabled')) return;
    try {
      const r = await api('GET', '/marketplace/admin/refund-requests?status=pending');
      this.refundsBadge = r.meta?.pending_count || 0;
      m.redraw();
    } catch (e) {
      // Badge é cosmético (contador no menu) — falha não bloqueia uso da aba.
      // Mas loga pra admin saber que tem um endpoint quebrado.
      console.warn('[marketplace admin] refund badge fetch failed:', e);
    }
  }

  switchSubTab(sub: 'orders' | 'refunds') {
    if (this.subTab === sub) return;
    this.subTab = sub;
    const base = app.route('extension', { id: 'ramon-marketplace' });
    const url = base + '?tab=orders' + (sub === 'refunds' ? '&sub=refunds' : '');
    m.route.set(url, null, { replace: true });
    if (sub === 'orders') this.load();
    m.redraw();
  }

  renderSubNav() {
    if (!app.forum.attribute('marketplace_refund_requests_enabled')) return null;
    return (
      <div className="MpSubNav">
        <button type="button" class={'MpSubNav-tab ' + (this.subTab === 'orders' ? 'is-active' : '')} onclick={() => this.switchSubTab('orders')}>
          <i class="fas fa-receipt" /> {app.translator.trans('ramon-marketplace.admin.orders.subnav_orders') || 'Pedidos'}
        </button>
        <button type="button" class={'MpSubNav-tab ' + (this.subTab === 'refunds' ? 'is-active' : '')} onclick={() => this.switchSubTab('refunds')}>
          <i class="fas fa-undo-alt" /> {app.translator.trans('ramon-marketplace.admin.orders.subnav_refunds') || 'Reembolsos'}
          {this.refundsBadge > 0 && <span class="MpSubNav-badge">{this.refundsBadge}</span>}
        </button>
      </div>
    );
  }

  async load() {
    this.loading = true;
    m.redraw();
    const p = new URLSearchParams();
    if (this.search) p.set('search', this.search);
    if (this.status) p.set('status', this.status);
    if (this.paymentStatus) p.set('payment_status', this.paymentStatus);
    const r = await api('GET', '/marketplace/admin/orders?' + p.toString());
    this.orders = r.data ?? [];
    this.loading = false;
    m.redraw();
  }

  view() {
    if (this.subTab === 'refunds') {
      return (
        <>
          {this.renderSubNav()}
          <RefundRequestsView />
        </>
      );
    }

    // base = path relativo (usado em m.route.set, dentro do SPA)
    // baseAbs = URL absoluta com /admin/ (usada em href, pra middle-click
    // / copy-link funcionar corretamente)
    const base = app.route('extension', { id: 'ramon-marketplace' });
    const baseAbs = app.forum.attribute('baseUrl') + '/admin' + base;
    return (
      <>
        {this.renderSubNav()}
        <div className="MarketplaceAdmin-header">
          <h2>{app.translator.trans('ramon-marketplace.admin.orders.title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <input
              className="FormControl"
              placeholder={app.translator.trans('ramon-marketplace.admin.orders.search') as unknown as string}
              value={this.search}
              oninput={(e: InputEvent) => {
                this.search = (e.target as HTMLInputElement).value;
                clearTimeout(this.searchTimer);
                this.searchTimer = setTimeout(() => this.load(), 250);
              }}
              onkeydown={(e: KeyboardEvent) => {
                if (e.key === 'Enter') {
                  clearTimeout(this.searchTimer);
                  this.load();
                }
              }}
            />
            <select
              className="FormControl"
              value={this.status}
              onchange={(e: Event) => {
                this.status = (e.target as HTMLSelectElement).value;
                this.load();
              }}
            >
              <option value="">{app.translator.trans('ramon-marketplace.admin.orders.filter_status_all')}</option>
              <option value="Pending">{app.translator.trans('ramon-marketplace.admin.orders.status_pending')}</option>
              <option value="Processing">{app.translator.trans('ramon-marketplace.admin.orders.status_processing')}</option>
              <option value="Shipped">{app.translator.trans('ramon-marketplace.admin.orders.status_shipped')}</option>
              <option value="Delivered">{app.translator.trans('ramon-marketplace.admin.orders.status_delivered')}</option>
              <option value="Cancelled">{app.translator.trans('ramon-marketplace.admin.orders.status_cancelled')}</option>
              <option value="Refunded">{app.translator.trans('ramon-marketplace.admin.orders.status_refunded')}</option>
            </select>
            <select
              className="FormControl"
              value={this.paymentStatus}
              onchange={(e: Event) => {
                this.paymentStatus = (e.target as HTMLSelectElement).value;
                this.load();
              }}
            >
              <option value="">{app.translator.trans('ramon-marketplace.admin.orders.filter_payment_all')}</option>
              <option value="pending">{app.translator.trans('ramon-marketplace.admin.orders.pay_pending')}</option>
              <option value="paid">{app.translator.trans('ramon-marketplace.admin.orders.pay_paid')}</option>
              <option value="failed">{app.translator.trans('ramon-marketplace.admin.orders.pay_failed')}</option>
              <option value="refunded">{app.translator.trans('ramon-marketplace.admin.orders.pay_refunded')}</option>
            </select>
          </div>
        </div>
        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.orders.length === 0 ? (
          <p>
            <em>—</em>
          </p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{app.translator.trans('ramon-marketplace.admin.orders.reference')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.orders.customer')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.orders.status')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.orders.payment')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.orders.total')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.orders.date')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>{o.reference}</td>
                  <td>{o.customer}</td>
                  <td>
                    <span className={`MarketplaceBadge MarketplaceBadge--${o.status.toLowerCase()}`}>{o.status}</span>
                  </td>
                  <td>
                    <span className={`MarketplaceBadge MarketplaceBadge--${o.payment_status}`}>{o.payment_status}</span>
                  </td>
                  <td>{formatMoney(o.total)}</td>
                  <td>{new Date(o.created_at).toLocaleString()}</td>
                  <td>
                    <a
                      className="Button Button--text"
                      href={baseAbs + '?tab=orders&order=' + o.id}
                      onclick={(e: MouseEvent) => {
                        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                        e.preventDefault();
                        m.route.set(base + '?tab=orders&order=' + o.id);
                      }}
                    >
                      {app.translator.trans('ramon-marketplace.admin.orders.view')}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }
}
