import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../../common/utils/api';

interface Attrs { page: any }

export default class SubscriptionsView {
  subs: any[] = [];
  loading = true;
  search = '';
  status = '';

  oninit() { this.load(); }

  async load() {
    this.loading = true;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.status) params.set('status', this.status);
    const r = await api('GET', '/marketplace/admin/subscriptions?' + params.toString());
    this.subs = r.data ?? [];
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) { return app.translator.trans('ramon-marketplace.admin.subscriptions.' + k, vars); }

  async cancel(sub: any, mode: 'now' | 'end_of_period') {
    const msg = mode === 'now' ? this.t('confirm_cancel_now') : this.t('confirm_cancel_eop');
    if (!window.confirm(msg as string)) return;
    try {
      const r = await api('DELETE', `/marketplace/admin/subscriptions/${sub.id}`, { mode });
      Object.assign(sub, r.data);
      app.alerts.show({ type: 'success' }, this.t('cancelled'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('cancel_error'));
    }
    m.redraw();
  }

  view() {
    return (
      <>
        <div className="MarketplaceAdmin-header">
          <h2>{this.t('title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <select
              className="FormControl"
              value={this.status}
              onchange={(e: Event) => {
                this.status = (e.target as HTMLSelectElement).value;
                this.load();
              }}
            >
              <option value="">{this.t('all_statuses')}</option>
              <option value="active">active</option>
              <option value="trialing">trialing</option>
              <option value="past_due">past_due</option>
              <option value="cancelled">cancelled</option>
              <option value="incomplete">incomplete</option>
              <option value="unpaid">unpaid</option>
            </select>
            <input
              className="FormControl"
              placeholder={this.t('search') as string}
              value={this.search}
              oninput={(e: InputEvent) => (this.search = (e.target as HTMLInputElement).value)}
              onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && this.load()}
            />
          </div>
        </div>

        {this.loading ? (
          <LoadingIndicator />
        ) : this.subs.length === 0 ? (
          <p className="helpText">—</p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{this.t('user')}</th>
                <th>{this.t('product')}</th>
                <th>{this.t('cycle')}</th>
                <th>{this.t('status')}</th>
                <th>{this.t('renews_at')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.subs.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td>
                    <strong>{s.username}</strong>
                    <br /><small style={{ color: 'var(--mp-muted)' }}>{s.email}</small>
                  </td>
                  <td>
                    <strong>{s.product_name}</strong>
                    {s.package_name && <><br /><code style={{ fontSize: 11 }}>{s.package_name}</code></>}
                  </td>
                  <td>{s.billing_cycle}</td>
                  <td>
                    <span className={`MarketplaceBadge MarketplaceBadge--${this.statusClass(s.status)}`}>
                      {s.status}
                    </span>
                    {s.cancel_at_period_end && (
                      <>
                        <br />
                        <small style={{ color: 'var(--mp-warning)' }}>{this.t('ends_after_period')}</small>
                      </>
                    )}
                  </td>
                  <td>
                    {s.current_period_end
                      ? new Date(s.current_period_end).toLocaleDateString()
                      : '—'}
                  </td>
                  <td>
                    {['active', 'trialing', 'past_due'].includes(s.status) && !s.cancel_at_period_end && (
                      <button className="Button Button--text" onclick={() => this.cancel(s, 'end_of_period')}>
                        <i className="fas fa-hourglass-end" /> {this.t('cancel_at_eop')}
                      </button>
                    )}
                    {['active', 'trialing', 'past_due'].includes(s.status) && (
                      <button className="Button Button--text" onclick={() => this.cancel(s, 'now')} style={{ color: 'var(--mp-danger)' }}>
                        <i className="fas fa-ban" /> {this.t('cancel_now')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }

  statusClass(s: string): string {
    switch (s) {
      case 'active':
      case 'trialing':  return 'paid';
      case 'past_due':
      case 'unpaid':
      case 'incomplete': return 'pending';
      case 'cancelled':
      case 'canceled':
      case 'incomplete_expired': return 'cancelled';
      default: return 'disabled';
    }
  }
}
