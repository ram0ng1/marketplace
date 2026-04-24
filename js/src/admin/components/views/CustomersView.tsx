import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';

export default class CustomersView {
  rows: any[] = [];
  loading = true;

  oninit() {
    api('GET', '/marketplace/admin/customers').then((r) => {
      this.rows = r.data ?? [];
      this.loading = false;
      m.redraw();
    });
  }

  view() {
    return (
      <>
        <h2>{app.translator.trans('ramon-marketplace.admin.customers.title')}</h2>
        {this.loading ? (
          <LoadingIndicator />
        ) : this.rows.length === 0 ? (
          <p><em>—</em></p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{app.translator.trans('ramon-marketplace.admin.customers.name')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.customers.email')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.customers.orders')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.customers.total_spent')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.customers.last')}</th>
              </tr>
            </thead>
            <tbody>
              {this.rows.map((r) => (
                <tr key={r.user_id ?? r.email}>
                  <td>{r.name}</td>
                  <td>{r.email}</td>
                  <td>{r.orders_count}</td>
                  <td>{formatMoney(r.total_spent)}</td>
                  <td>{r.last_order_at ? new Date(r.last_order_at).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }
}
