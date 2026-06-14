import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';

export default class DashboardView {
  stats: any = null;
  activity: any[] = [];
  loading = true;

  oninit() {
    this.loadAll();
  }

  async loadAll() {
    try {
      const [s, a] = await Promise.all([api('GET', '/marketplace/admin/stats'), api('GET', '/marketplace/admin/activity')]);
      this.stats = s.data;
      this.activity = a.data ?? [];
    } catch (e) {
      app.alerts.show({ type: 'error' }, 'Failed to load dashboard');
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /** Navega para uma aba do painel (mesma base de rota do AdminNav). */
  go(tab: string) {
    const base = app.route('extension', { id: 'ramon-marketplace' });
    m.route.set(tab === 'dashboard' ? base : base + '?tab=' + tab);
  }

  quick(icon: string, tab: string, key: string) {
    const base = app.route('extension', { id: 'ramon-marketplace' });
    const href = tab === 'dashboard' ? base : base + '?tab=' + tab;
    return (
      <a
        className="MpQuick-card"
        href={href}
        onclick={(e: MouseEvent) => {
          e.preventDefault();
          this.go(tab);
        }}
      >
        <i className={'fas ' + icon} />
        <span>{app.translator.trans('ramon-marketplace.admin.nav.' + key)}</span>
      </a>
    );
  }

  view() {
    if (this.loading || !this.stats) return <Skeleton variant="table" rows={5} />;
    const s = this.stats;
    const sellersEnabled = app.data.settings?.['marketplace.sellers_enabled'] === '1';
    return (
      <>
        <div className="MpDash-head">
          <h2>{app.translator.trans('ramon-marketplace.admin.dashboard.title')}</h2>
          <p>{app.translator.trans('ramon-marketplace.admin.dashboard.subtitle')}</p>
        </div>

        <div className="MarketplaceStats">
          {this.stat('fa-dollar-sign', 'revenue', formatMoney(s.totals.revenue))}
          {this.stat('fa-shopping-bag', 'orders', String(s.totals.orders))}
          {this.stat('fa-clock', 'pending', String(s.totals.pending))}
          {this.stat('fa-box', 'products', String(s.totals.products))}
          {this.stat('fa-users', 'customers', String(s.totals.customers))}
        </div>

        <p className="MpDash-label">{app.translator.trans('ramon-marketplace.admin.dashboard.quick_actions')}</p>
        <div className="MpQuick">
          {this.quick('fa-box', 'products', 'products')}
          {this.quick('fa-shopping-bag', 'orders', 'orders')}
          {this.quick('fa-layer-group', 'plans', 'plans')}
          {this.quick('fa-ticket-alt', 'coupons', 'coupons')}
          {sellersEnabled ? this.quick('fa-store', 'sellers', 'sellers') : null}
          {this.quick('fa-cog', 'settings', 'settings')}
        </div>

        <div className="MarketplaceDash-row">
          <section className="MarketplaceDash-panel">
            <h3>{app.translator.trans('ramon-marketplace.admin.dashboard.top_products')}</h3>
            <ul className="MarketplaceDash-topProducts">
              {(s.top_products || []).length === 0 ? (
                <li>
                  <em>—</em>
                </li>
              ) : (
                (s.top_products || []).map((p: any) => (
                  <li key={p.product_id}>
                    <span>{p.product_name}</span>
                    <strong>
                      {p.qty} × ({formatMoney(p.revenue)})
                    </strong>
                  </li>
                ))
              )}
            </ul>
          </section>
          <section className="MarketplaceDash-panel">
            <h3>{app.translator.trans('ramon-marketplace.admin.dashboard.by_status')}</h3>
            <ul className="MarketplaceDash-status">
              {Object.entries(s.by_status || {}).length === 0 ? (
                <li>
                  <em>—</em>
                </li>
              ) : (
                Object.entries(s.by_status || {}).map(([k, v]) => (
                  <li key={k}>
                    <span className={`MarketplaceBadge MarketplaceBadge--${String(k).toLowerCase()}`}>{k}</span>
                    <strong>{String(v)}</strong>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>

        <section className="MarketplaceDash-panel">
          <h3>{app.translator.trans('ramon-marketplace.admin.dashboard.recent_activity')}</h3>
          {this.activity.length === 0 ? (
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
                  <th>{app.translator.trans('ramon-marketplace.admin.orders.total')}</th>
                  <th>{app.translator.trans('ramon-marketplace.admin.orders.date')}</th>
                </tr>
              </thead>
              <tbody>
                {this.activity.map((o) => (
                  <tr key={o.id}>
                    <td>#{o.id}</td>
                    <td>{o.reference}</td>
                    <td>{o.customer}</td>
                    <td>
                      <span className={`MarketplaceBadge MarketplaceBadge--${o.status.toLowerCase()}`}>{o.status}</span>
                    </td>
                    <td>{formatMoney(o.total)}</td>
                    <td>{new Date(o.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </>
    );
  }

  stat(icon: string, key: string, value: string) {
    return (
      <div className="MarketplaceStats-card">
        <i className={'fas ' + icon} />
        <div>
          <div className="MarketplaceStats-label">{app.translator.trans('ramon-marketplace.admin.dashboard.stats.' + key)}</div>
          <div className="MarketplaceStats-value">{value}</div>
        </div>
      </div>
    );
  }
}
