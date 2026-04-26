import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../../common/utils/api';

declare const m: any;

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
  manual?: boolean;
};

// Formata data no fuso America/Sao_Paulo (UTC-3)
const formatSp = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

export default class LicensesView {
  licenses: License[] = [];
  loading = true;
  search = '';
  status = '';
  private searchTimer: any = null;

  // Criação manual
  creating = false;
  createForm: { user_id: string; product_id: string; expires_at: string; note: string } = {
    user_id: '', product_id: '', expires_at: '', note: ''
  };
  showCreate = false;

  // Verificação em tempo real
  checking = false;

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
      const pushed = r.data.pushed;
      const msgKey = willRevoke
        ? (pushed === true ? 'revoked_pushed' : (pushed === false ? 'revoked_no_push' : 'revoked'))
        : 'reactivated';
      app.alerts.show({ type: 'success' }, this.t(msgKey));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
    m.redraw();
  }

  async unlockDomain(lic: License) {
    if (!lic.license_domain) return;
    const msg = this.t('confirm_unlock_domain', { domain: lic.license_domain });
    if (!window.confirm(msg as string)) return;
    try {
      const r = await api('PATCH', `/marketplace/admin/licenses/${lic.scope}/${lic.id}`, {
        action: 'unlock_domain',
      });
      lic.license_domain = r.data.license_domain ?? null;
      app.alerts.show({ type: 'success' }, this.t('domain_unlocked'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
    m.redraw();
  }

  async checkNow() {
    if (this.checking) return;
    this.checking = true;
    m.redraw();
    try {
      const r = await api('POST', '/marketplace/admin/licenses/check-now');
      const d = r.data;
      app.alerts.show(
        { type: d.failed > 0 ? 'warning' : 'success' },
        this.t('check_now_result', d) as any
      );
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('check_now_error'));
    } finally {
      this.checking = false;
      m.redraw();
    }
  }

  openCreate() {
    this.createForm = { user_id: '', product_id: '', expires_at: '', note: '' };
    this.showCreate = true;
    m.redraw();
  }

  closeCreate() {
    this.showCreate = false;
    m.redraw();
  }

  async submitCreate() {
    if (this.creating) return;
    const uid = parseInt(this.createForm.user_id, 10);
    const pid = parseInt(this.createForm.product_id, 10);
    if (!uid || !pid) {
      app.alerts.show({ type: 'error' }, this.t('create_missing_fields'));
      return;
    }
    this.creating = true;
    try {
      const r = await api('POST', '/marketplace/admin/licenses', {
        user_id:    uid,
        product_id: pid,
        expires_at: this.createForm.expires_at || null,
        note:       this.createForm.note || null,
      });
      app.alerts.show({ type: 'success' }, (this.t('created_with_key', { key: r.data.license_key }) as any));
      this.showCreate = false;
      await this.load();
    } catch (e: any) {
      const code = e?.response?.error ?? 'create_error';
      app.alerts.show({ type: 'error' }, this.t(code));
    } finally {
      this.creating = false;
      m.redraw();
    }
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
            <button
              type="button"
              className="Button Button--primary"
              onclick={() => this.openCreate()}
            >
              <i className="fas fa-plus" /> {this.t('create_manual')}
            </button>
            <button
              type="button"
              className="Button"
              disabled={this.checking}
              onclick={() => this.checkNow()}
            >
              <i className={this.checking ? 'fas fa-circle-notch fa-spin' : 'fas fa-sync-alt'} />{' '}
              {this.t('check_now')}
            </button>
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
              oninput={(e: InputEvent) => {
                this.search = (e.target as HTMLInputElement).value;
                clearTimeout(this.searchTimer);
                this.searchTimer = setTimeout(() => this.load(), 250);
              }}
              onkeydown={(e: KeyboardEvent) => {
                if (e.key === 'Enter') { clearTimeout(this.searchTimer); this.load(); }
              }}
            />
          </div>
        </div>

        {this.showCreate && this.renderCreateModal()}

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
                      {l.manual && <> · <em>{this.t('manual')}</em></>}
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
                      <div className="MarketplaceAdmin-domainCell">
                        <i className="fas fa-globe" style={{ color: 'var(--mp-muted)', marginRight: 4 }} />
                        <span>{l.license_domain}</span>
                        <button
                          type="button"
                          className="Button Button--text"
                          title={this.t('unlock_domain') as string}
                          onclick={() => this.unlockDomain(l)}
                        >
                          <i className="fas fa-unlock" />
                        </button>
                      </div>
                    ) : (
                      <small style={{ color: 'var(--mp-muted)' }}>—</small>
                    )}
                  </td>
                  <td>
                    {l.last_checked_at ? (
                      <small title={formatSp(l.last_checked_at)}>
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

  renderCreateModal() {
    return (
      <div className="MarketplaceAdmin-modalBackdrop" onclick={() => this.closeCreate()}>
        <div
          className="MarketplaceAdmin-modal"
          onclick={(e: Event) => e.stopPropagation()}
        >
          <header>
            <h3>{this.t('create_manual_title')}</h3>
            <button
              type="button"
              className="Button Button--text"
              onclick={() => this.closeCreate()}
            >
              <i className="fas fa-times" />
            </button>
          </header>
          <p className="helpText">{this.t('create_manual_hint')}</p>

          <div className="Form-group">
            <label>{this.t('f_user_id')}</label>
            <input
              type="number"
              className="FormControl"
              placeholder="ex: 23"
              value={this.createForm.user_id}
              oninput={(e: InputEvent) => (this.createForm.user_id = (e.target as HTMLInputElement).value)}
            />
          </div>

          <div className="Form-group">
            <label>{this.t('f_product_id')}</label>
            <input
              type="number"
              className="FormControl"
              placeholder="ex: 4"
              value={this.createForm.product_id}
              oninput={(e: InputEvent) => (this.createForm.product_id = (e.target as HTMLInputElement).value)}
            />
          </div>

          <div className="Form-group">
            <label>{this.t('f_expires_at')}</label>
            <input
              type="datetime-local"
              className="FormControl"
              value={this.createForm.expires_at}
              oninput={(e: InputEvent) => (this.createForm.expires_at = (e.target as HTMLInputElement).value)}
            />
            <small className="helpText">{this.t('f_expires_hint')}</small>
          </div>

          <div className="Form-group">
            <label>{this.t('f_note')}</label>
            <input
              type="text"
              className="FormControl"
              placeholder={this.t('f_note_placeholder') as string}
              value={this.createForm.note}
              oninput={(e: InputEvent) => (this.createForm.note = (e.target as HTMLInputElement).value)}
            />
          </div>

          <footer>
            <button
              type="button"
              className="Button"
              onclick={() => this.closeCreate()}
            >
              {this.t('cancel')}
            </button>
            <button
              type="button"
              className="Button Button--primary"
              disabled={this.creating}
              onclick={() => this.submitCreate()}
            >
              {this.creating ? <i className="fas fa-circle-notch fa-spin" /> : <i className="fas fa-check" />}{' '}
              {this.t('create')}
            </button>
          </footer>
        </div>
      </div>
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
