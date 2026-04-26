import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';

export default class OrdersView {
  orders: any[] = [];
  loading = true;
  search = '';
  status = '';
  paymentStatus = '';
  private searchTimer: any = null;

  oninit() {
    this.load();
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
    // base = path relativo (usado em m.route.set, dentro do SPA)
    // baseAbs = URL absoluta com /admin/ (usada em href, pra middle-click
    // / copy-link funcionar corretamente)
    const base    = app.route('extension', { id: 'ramon-marketplace' });
    const baseAbs = app.forum.attribute('baseUrl') + '/admin' + base;
    return (
      <>
        <div className="MarketplaceAdmin-header">
          <h2>{app.translator.trans('ramon-marketplace.admin.orders.title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <input
              className="FormControl"
              placeholder={app.translator.trans('ramon-marketplace.admin.orders.search') as string}
              value={this.search}
              oninput={(e: InputEvent) => {
                this.search = (e.target as HTMLInputElement).value;
                clearTimeout(this.searchTimer);
                this.searchTimer = setTimeout(() => this.load(), 250);
              }}
              onkeydown={(e: KeyboardEvent) => {
                if (e.key === 'Enter') { clearTimeout(this.searchTimer); this.load(); }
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
              <option value="">All statuses</option>
              <option>Pending</option>
              <option>Processing</option>
              <option>Shipped</option>
              <option>Delivered</option>
              <option>Cancelled</option>
              <option>Refunded</option>
            </select>
            <select
              className="FormControl"
              value={this.paymentStatus}
              onchange={(e: Event) => {
                this.paymentStatus = (e.target as HTMLSelectElement).value;
                this.load();
              }}
            >
              <option value="">All payments</option>
              <option value="pending">pending</option>
              <option value="paid">paid</option>
              <option value="failed">failed</option>
              <option value="refunded">refunded</option>
            </select>
          </div>
        </div>
        {this.loading ? (
          <LoadingIndicator />
        ) : this.orders.length === 0 ? (
          <p><em>—</em></p>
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
                    <span className={`MarketplaceBadge MarketplaceBadge--${o.payment_status}`}>
                      {o.payment_status}
                    </span>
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
