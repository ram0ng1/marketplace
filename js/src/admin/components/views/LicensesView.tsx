import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../../common/utils/api';

interface Attrs { page: any }

type License = {
  scope: 'subscription' | 'one_time';
  id: number;
  username: string;
  email: string;
  product_name: string;
  package_name: string | null;
  license_key: string;
  license_domain: string | null;
  last_checked_at: string | null;
  license_revoked_at: string | null;
  active: boolean;
  display_status: string;
  current_period_end?: string;
  stripe_status?: string;
  order_ref?: string;
};

export default class LicensesView {
  licenses: License[] = [];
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
    const r = await api('GET', '/marketplace/admin/licenses?' + params.toString());
    this.licenses = r.data ?? [];
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) { return app.translator.trans('ramon-marketplace.admin.licenses.' + k, vars); }

  async toggle(lic: License) {
    const willRevoke = !lic.license_revoked_at;
    const msg = willRevoke ? this.t('confirm_revoke') : this.t('confirm_reactivate');
    if (!window.confirm(msg as string)) return;
    try {
      const r = await api('PATCH', `/marketplace/admin/licenses/${lic.scope}/${lic.id}`, {
        action: willRevoke ? 'revoke' : 'reactivate',
      });
      lic.license_revoked_at = r.data.revoked ? new Date().toISOString() : null;
      lic.active = !r.data.revoked && lic.display_status !== 'cancelled';
      lic.display_status = r.data.revoked ? 'revoked' : (lic.scope === 'subscription' ? (lic.stripe_status || 'active') : 'active');
      app.alerts.show({ type: 'success' }, this.t(willRevoke ? 'revoked' : 'reactivated'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
    m.redraw();
  }

  copy(text: string) {
    navigator.clipboard?.writeText(text);
    app.alerts.show({ type: 'success' }, this.t('copied') || 'Copiado');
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
              <option value="active">{this.t('st_active')}</option>
              <option value="trialing">{this.t('st_trialing')}</option>
              <option value="past_due">{this.t('st_past_due')}</option>
              <option value="cancelled">{this.t('st_cancelled')}</option>
              <option value="revoked">{this.t('st_revoked')}</option>
              <option value="not_paid">{this.t('st_not_paid')}</option>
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
        ) : this.licenses.length === 0 ? (
          <div className="MarketplaceAdmin-emptyHint">
            <i className="fas fa-key" />
            <p>{this.t('empty')}</p>
            <small className="helpText">{this.t('empty_hint')}</small>
          </div>
        ) : (
          <table className="MarketplaceAdmin-table MarketplaceAdmin-licensesTable">
            <thead>
              <tr>
                <th>{this.t('user')}</th>
                <th>{this.t('package')}</th>
                <th>{this.t('license_key')}</th>
                <th>{this.t('domain')}</th>
                <th>{this.t('last_check')}</th>
                <th>{this.t('status')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.licenses.map((l) => (
                <tr key={l.scope + l.id} className={l.license_revoked_at ? 'is-revoked' : ''}>
                  <td>
                    <strong>{l.username}</strong>
                    <br />
                    <small style={{ color: 'var(--mp-muted)' }}>{l.email}</small>
                  </td>
                  <td>
                    <code style={{ fontSize: 11 }}>{l.package_name || '—'}</code>
                    <br />
                    <small style={{ color: 'var(--mp-muted)' }}>
                      {l.product_name} · {l.scope === 'subscription' ? this.t('sub') : this.t('one_time')}
                    </small>
                  </td>
                  <td>
                    <code
                      style={{ fontSize: 10, cursor: 'pointer' }}
                      onclick={() => this.copy(l.license_key)}
                      title={this.t('click_to_copy') as string}
                    >
                      {l.license_key.substring(0, 16)}…
                    </code>
                  </td>
                  <td>
                    {l.license_domain ? (
                      <>
                        <i className="fas fa-globe" style={{ color: 'var(--mp-muted)', marginRight: 4 }} />
                        <span>{l.license_domain}</span>
                      </>
                    ) : (
                      <small style={{ color: 'var(--mp-muted)' }}>—</small>
                    )}
                  </td>
                  <td>
                    {l.last_checked_at ? (
                      <small title={new Date(l.last_checked_at).toLocaleString()}>
                        {this.relativeTime(l.last_checked_at)}
                      </small>
                    ) : (
                      <small style={{ color: 'var(--mp-warning)' }}>{this.t('never')}</small>
                    )}
                  </td>
                  <td>
                    <span className={'MarketplaceBadge MarketplaceBadge--' + this.statusClass(l)}>
                      {l.license_revoked_at
                        ? this.t('st_revoked')
                        : (l.display_status ? (this.t('st_' + l.display_status) || l.display_status) : '—')}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="Button Button--text"
                      style={{ color: l.license_revoked_at ? 'var(--mp-success)' : 'var(--mp-danger)' }}
                      onclick={() => this.toggle(l)}
                    >
                      {l.license_revoked_at ? (
                        <><i className="fas fa-check-circle" /> {this.t('reactivate')}</>
                      ) : (
                        <><i className="fas fa-ban" /> {this.t('revoke')}</>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }

  statusClass(l: License): string {
    if (l.license_revoked_at) return 'cancelled';
    switch (l.display_status) {
      case 'active':
      case 'trialing':
      case 'paid':     return 'paid';
      case 'past_due':
      case 'not_paid':
      case 'incomplete': return 'pending';
      default: return 'cancelled';
    }
  }

  relativeTime(iso: string): string {
    const t = new Date(iso).getTime();
    const diff = Date.now() - t;
    if (diff < 60000) return this.t('just_now') as string;
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return mins + 'm';
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h';
    const days = Math.floor(hrs / 24);
    return days + 'd';
  }
}
