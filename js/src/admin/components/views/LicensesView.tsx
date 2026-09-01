import app from 'flarum/admin/app';
import { copyValue } from '../../../common/utils/clipboard';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';

declare const m: any;

interface Attrs {
  page: any;
}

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
  // Camada 5
  domains_count?: number;
  domains_blocked?: number;
  is_suspicious?: boolean;
};

type LicenseDomain = {
  id: number;
  domain: string;
  source: 'auto' | 'admin';
  blocked: boolean;
  first_ip: string | null;
  last_ip: string | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
  check_count: number;
};

type TelemetryRow = {
  id: number;
  domain: string | null;
  ip: string | null;
  user_agent: string | null;
  php_version: string | null;
  flarum_version: string | null;
  package: string | null;
  result: string | null;
  recorded_at: string | null;
};

// Formata data no fuso America/Sao_Paulo (UTC-3)
const formatSp = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

export default class LicensesView {
  licenses: License[] = [];
  loading = true;
  search = '';
  status = '';
  onlySuspicious = false;
  config: { max_domains: number; suspicious_window: number } = { max_domains: 3, suspicious_window: 24 };
  private searchTimer: any = null;

  // Drilldown (Camada 5)
  drilldownKey: string | null = null;
  drilldownLoading = false;
  drilldownDomains: LicenseDomain[] = [];
  drilldownTelemetry: TelemetryRow[] = [];
  newDomainInput = '';

  // Criação manual
  creating = false;
  createForm: { user_id: string; product_id: string; expires_at: string; note: string } = {
    user_id: '',
    product_id: '',
    expires_at: '',
    note: '',
  };
  showCreate = false;

  // Verificação em tempo real
  checking = false;

  oninit() {
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.status) params.set('status', this.status);
    if (this.onlySuspicious) params.set('only_suspicious', '1');
    const r = await api('GET', '/marketplace/admin/licenses?' + params.toString());
    this.licenses = r.data ?? [];
    this.config = r.config ?? this.config;
    this.loading = false;
    m.redraw();
  }

  async openDrilldown(key: string) {
    this.drilldownKey = key;
    this.drilldownLoading = true;
    this.drilldownDomains = [];
    this.drilldownTelemetry = [];
    m.redraw();
    try {
      const r = await api('GET', `/marketplace/admin/licenses/by-key/${encodeURIComponent(key)}`);
      this.drilldownDomains = r.data?.domains ?? [];
      this.drilldownTelemetry = r.data?.telemetry ?? [];
    } catch {
      this.drilldownDomains = [];
      this.drilldownTelemetry = [];
    } finally {
      this.drilldownLoading = false;
      m.redraw();
    }
  }

  closeDrilldown() {
    this.drilldownKey = null;
    this.drilldownDomains = [];
    this.drilldownTelemetry = [];
    this.newDomainInput = '';
    m.redraw();
  }

  async addDomain() {
    if (!this.drilldownKey || !this.newDomainInput.trim()) return;
    try {
      await api('POST', `/marketplace/admin/licenses/by-key/${encodeURIComponent(this.drilldownKey)}/domains`, {
        domain: this.newDomainInput.trim(),
      });
      this.newDomainInput = '';
      await this.openDrilldown(this.drilldownKey);
      this.load();
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, this.t('domain_add_error') || 'Falha ao adicionar domínio');
    }
  }

  async toggleDomain(domain: LicenseDomain) {
    if (!this.drilldownKey) return;
    try {
      await api('PATCH', `/marketplace/admin/licenses/by-key/${encodeURIComponent(this.drilldownKey)}/domains/${domain.id}`, {
        blocked: !domain.blocked,
      });
      domain.blocked = !domain.blocked;
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('domain_toggle_error') || 'Falha ao atualizar');
    }
  }

  async removeDomain(domain: LicenseDomain) {
    if (!this.drilldownKey) return;
    const ok = await confirmAsync({
      title: (this.t('confirm_remove_domain_title') as unknown as string) || 'Remover domínio',
      message: (this.t('confirm_remove_domain', { domain: domain.domain }) as unknown as string) || `Remover ${domain.domain}?`,
      confirmLabel: (this.t('confirm_remove_action') as unknown as string) || 'Remover',
      danger: true,
    });
    if (!ok) return;
    try {
      await api('DELETE', `/marketplace/admin/licenses/by-key/${encodeURIComponent(this.drilldownKey)}/domains/${domain.id}`);
      this.drilldownDomains = this.drilldownDomains.filter((d) => d.id !== domain.id);
      this.load();
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('domain_remove_error') || 'Falha ao remover');
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.licenses.' + k, vars);
  }

  async toggle(lic: License) {
    const willRevoke = !lic.license_revoked_at;
    const ok = await confirmAsync({
      title: willRevoke
        ? (this.t('confirm_revoke_title') as unknown as string) || 'Revogar licença'
        : (this.t('confirm_reactivate_title') as unknown as string) || 'Reativar licença',
      message: (willRevoke ? this.t('confirm_revoke') : this.t('confirm_reactivate')) as unknown as string,
      confirmLabel: willRevoke ? 'Revogar' : 'Reativar',
      danger: willRevoke,
    });
    if (!ok) return;
    try {
      const r = await api('PATCH', `/marketplace/admin/licenses/${lic.scope}/${lic.id}`, {
        action: willRevoke ? 'revoke' : 'reactivate',
      });
      lic.license_revoked_at = r.data.revoked ? new Date().toISOString() : null;
      lic.active = !r.data.revoked && lic.display_status !== 'cancelled';
      lic.display_status = r.data.revoked ? 'revoked' : lic.scope === 'subscription' ? lic.stripe_status || 'active' : 'active';
      const pushed = r.data.pushed;
      const msgKey = willRevoke ? (pushed === true ? 'revoked_pushed' : pushed === false ? 'revoked_no_push' : 'revoked') : 'reactivated';
      app.alerts.show({ type: 'success' }, this.t(msgKey));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
    m.redraw();
  }

  async unlockDomain(lic: License) {
    if (!lic.license_domain) return;
    const ok = await confirmAsync({
      title: (this.t('confirm_unlock_title') as unknown as string) || 'Desbloquear domínio',
      message: this.t('confirm_unlock_domain', { domain: lic.license_domain }) as unknown as string,
      confirmLabel: (this.t('confirm_unlock_action') as unknown as string) || 'Desbloquear',
    });
    if (!ok) return;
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
      app.alerts.show({ type: d.failed > 0 ? 'warning' : 'success' }, this.t('check_now_result', d) as any);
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
        user_id: uid,
        product_id: pid,
        expires_at: this.createForm.expires_at || null,
        note: this.createForm.note || null,
      });
      app.alerts.show({ type: 'success' }, this.t('created_with_key', { key: r.data.license_key }) as any);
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

  /** ClickFix: chave é valor opaco — uma linha, sem caractere de controle. */
  async copy(text: string) {
    const ok = await copyValue(text);
    app.alerts.show(
      { type: ok ? 'success' : 'error' },
      ok ? this.t('copied') || 'Copiado' : this.t('copy_refused') || 'Nada copiado: conteúdo suspeito.'
    );
  }

  view() {
    return (
      <>
        <div className="MarketplaceAdmin-header">
          <h2>{this.t('title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <button type="button" className="Button Button--primary" onclick={() => this.openCreate()}>
              <i className="fas fa-plus" /> {this.t('create_manual')}
            </button>
            <button type="button" className="Button" disabled={this.checking} onclick={() => this.checkNow()}>
              <i className={this.checking ? 'fas fa-circle-notch fa-spin' : 'fas fa-sync-alt'} /> {this.t('check_now')}
            </button>
            <label className="MpLicSuspiciousToggle" title={this.t('only_suspicious_hint') as unknown as string}>
              <input
                type="checkbox"
                checked={this.onlySuspicious}
                onchange={(e: Event) => {
                  this.onlySuspicious = (e.target as HTMLInputElement).checked;
                  this.load();
                }}
              />
              <i className="fas fa-exclamation-triangle" />
              <span>{this.t('only_suspicious') || 'Apenas suspeitas'}</span>
            </label>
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
              placeholder={this.t('search') as unknown as string}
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
          </div>
        </div>

        {this.showCreate && this.renderCreateModal()}

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.licenses.length === 0 ? (
          <EmptyState icon="fa-key" title={this.t('empty') as unknown as string} description={this.t('empty_hint') as unknown as string} />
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
                    <code style={{ fontSize: 11 }}>{l.package_name || '-'}</code>
                    <br />
                    <small style={{ color: 'var(--mp-muted)' }}>
                      {l.product_name} · {l.scope === 'subscription' ? this.t('sub') : this.t('one_time')}
                      {l.manual && (
                        <>
                          {' '}
                          · <em>{this.t('manual')}</em>
                        </>
                      )}
                    </small>
                  </td>
                  <td>
                    <code
                      style={{ fontSize: 10, cursor: 'pointer' }}
                      onclick={() => this.copy(l.license_key)}
                      title={this.t('click_to_copy') as unknown as string}
                    >
                      {l.license_key.substring(0, 16)}…
                    </code>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="Button Button--text MpLicDomainCell"
                      onclick={() => this.openDrilldown(l.license_key)}
                      title={(this.t('open_drilldown') as unknown as string) || 'Ver domínios + telemetria'}
                    >
                      <i className="fas fa-globe" />
                      <span
                        className={
                          'MpLicDomainCell-count' +
                          (l.is_suspicious ? ' is-suspicious' : '') +
                          ((l.domains_count ?? 0) >= this.config.max_domains ? ' is-full' : '')
                        }
                      >
                        {l.domains_count ?? 0}/{this.config.max_domains}
                      </span>
                      {l.is_suspicious && (
                        <i
                          className="fas fa-exclamation-triangle"
                          style={{ color: '#ef4444', marginLeft: 4 }}
                          title={(this.t('suspicious_hint') as unknown as string) || 'Vazamento detectado'}
                        />
                      )}
                      {!!l.domains_blocked && (
                        <small style={{ color: 'var(--mp-muted)', marginLeft: 6 }}>
                          ({l.domains_blocked} {this.t('blocked') || 'bloqueado'})
                        </small>
                      )}
                    </button>
                  </td>
                  <td>
                    {l.last_checked_at ? (
                      <small title={formatSp(l.last_checked_at)}>{this.relativeTime(l.last_checked_at)}</small>
                    ) : (
                      <small style={{ color: 'var(--mp-warning)' }}>{this.t('never')}</small>
                    )}
                  </td>
                  <td>
                    <span className={'MarketplaceBadge MarketplaceBadge--' + this.statusClass(l)}>
                      {l.license_revoked_at ? this.t('st_revoked') : l.display_status ? this.t('st_' + l.display_status) || l.display_status : '-'}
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
                        <>
                          <i className="fas fa-check-circle" /> {this.t('reactivate')}
                        </>
                      ) : (
                        <>
                          <i className="fas fa-ban" /> {this.t('revoke')}
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {this.drilldownKey && this.renderDrilldown()}
      </>
    );
  }

  /** Painel modal lateral: detalhes de uma licença (domínios + telemetria). */
  renderDrilldown() {
    return (
      <div
        className="MpLicDrilldown"
        onclick={(e: Event) => {
          if ((e.target as HTMLElement).classList.contains('MpLicDrilldown')) this.closeDrilldown();
        }}
      >
        <div className="MpLicDrilldown-panel">
          <header className="MpLicDrilldown-head">
            <h3>
              <i className="fas fa-key" /> {this.t('drilldown_title') || 'Licença'} <code>{this.drilldownKey?.substring(0, 12)}…</code>
            </h3>
            <button type="button" className="Button Button--icon" onclick={() => this.closeDrilldown()}>
              <i className="fas fa-times" />
            </button>
          </header>

          {this.drilldownLoading ? (
            <Skeleton variant="table" rows={5} />
          ) : (
            <>
              {/* Domínios autorizados */}
              <section className="MpLicDrilldown-section">
                <h4>
                  <i className="fas fa-globe" /> {this.t('domains') || 'Domínios autorizados'}{' '}
                  <small>
                    ({this.drilldownDomains.filter((d) => !d.blocked).length}/{this.config.max_domains})
                  </small>
                </h4>

                <div className="MpLicDrilldown-add">
                  <input
                    type="text"
                    className="FormControl"
                    placeholder={(this.t('domain_placeholder') as unknown as string) || 'site.com'}
                    value={this.newDomainInput}
                    oninput={(e: InputEvent) => {
                      this.newDomainInput = (e.target as HTMLInputElement).value;
                    }}
                    onkeydown={(e: KeyboardEvent) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        this.addDomain();
                      }
                    }}
                  />
                  <button type="button" className="Button Button--primary" onclick={() => this.addDomain()}>
                    <i className="fas fa-plus" /> {this.t('add_domain') || 'Adicionar'}
                  </button>
                </div>

                {this.drilldownDomains.length === 0 ? (
                  <p className="helpText">{this.t('no_domains') || 'Nenhum domínio registrado ainda.'}</p>
                ) : (
                  <table className="MarketplaceAdmin-table">
                    <thead>
                      <tr>
                        <th>{this.t('domain') || 'Domínio'}</th>
                        <th>{this.t('source') || 'Origem'}</th>
                        <th>{this.t('checks') || 'Checks'}</th>
                        <th>{this.t('last_seen') || 'Último visto'}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {this.drilldownDomains.map((d) => (
                        <tr key={d.id} style={{ opacity: d.blocked ? 0.5 : 1 }}>
                          <td>
                            <strong>{d.domain}</strong>
                            {d.blocked && (
                              <span className="MarketplaceBadge MarketplaceBadge--disabled" style={{ marginLeft: 6 }}>
                                {this.t('domain_blocked')}
                              </span>
                            )}
                          </td>
                          <td>
                            <span className={'MarketplaceBadge MarketplaceBadge--' + (d.source === 'admin' ? 'paid' : 'pending')}>{d.source}</span>
                          </td>
                          <td>{d.check_count}</td>
                          <td>
                            <small>{d.last_seen_at ? formatSp(d.last_seen_at) : '-'}</small>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <button type="button" className="Button Button--text" onclick={() => this.toggleDomain(d)}>
                              <i className={d.blocked ? 'fas fa-unlock' : 'fas fa-ban'} />{' '}
                              {d.blocked ? this.t('unblock') || 'Desbloquear' : this.t('block') || 'Bloquear'}
                            </button>
                            <button
                              type="button"
                              className="Button Button--text"
                              style={{ color: 'var(--mp-danger)' }}
                              onclick={() => this.removeDomain(d)}
                            >
                              <i className="fas fa-trash" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* Telemetria — últimas 48h */}
              <section className="MpLicDrilldown-section">
                <h4>
                  <i className="fas fa-stream" /> {this.t('telemetry') || 'Telemetria (48h)'} <small>({this.drilldownTelemetry.length})</small>
                </h4>
                {this.drilldownTelemetry.length === 0 ? (
                  <p className="helpText">{this.t('no_telemetry') || 'Sem registros recentes.'}</p>
                ) : (
                  <table className="MarketplaceAdmin-table MpLicDrilldown-tele">
                    <thead>
                      <tr>
                        <th>{this.t('when') || 'Quando'}</th>
                        <th>{this.t('domain') || 'Domínio'}</th>
                        <th>{this.t('ip') || 'IP'}</th>
                        <th>{this.t('versions') || 'Versões'}</th>
                        <th>{this.t('result') || 'Resultado'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {this.drilldownTelemetry.map((t) => (
                        <tr key={t.id}>
                          <td>
                            <small>{t.recorded_at ? formatSp(t.recorded_at) : '-'}</small>
                          </td>
                          <td>
                            <small>{t.domain || '-'}</small>
                          </td>
                          <td>
                            <small>{t.ip || '-'}</small>
                          </td>
                          <td>
                            <small>{`php ${t.php_version || '?'} / flarum ${t.flarum_version || '?'}`}</small>
                          </td>
                          <td>
                            <span className={'MarketplaceBadge MarketplaceBadge--' + (t.result === 'ok' ? 'paid' : 'pending')}>
                              {t.result || '-'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    );
  }

  renderCreateModal() {
    return (
      <div className="MarketplaceAdmin-modalBackdrop" onclick={() => this.closeCreate()}>
        <div className="MarketplaceAdmin-modal" onclick={(e: Event) => e.stopPropagation()}>
          <header>
            <h3>{this.t('create_manual_title')}</h3>
            <button type="button" className="Button Button--text" onclick={() => this.closeCreate()}>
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
              placeholder={this.t('f_note_placeholder') as unknown as string}
              value={this.createForm.note}
              oninput={(e: InputEvent) => (this.createForm.note = (e.target as HTMLInputElement).value)}
            />
          </div>

          <footer>
            <button type="button" className="Button" onclick={() => this.closeCreate()}>
              {this.t('cancel')}
            </button>
            <button type="button" className="Button Button--primary" disabled={this.creating} onclick={() => this.submitCreate()}>
              {this.creating ? <i className="fas fa-circle-notch fa-spin" /> : <i className="fas fa-check" />} {this.t('create')}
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
      case 'paid':
        return 'paid';
      case 'past_due':
      case 'not_paid':
      case 'incomplete':
        return 'pending';
      default:
        return 'cancelled';
    }
  }

  relativeTime(iso: string): string {
    const t = new Date(iso).getTime();
    const diff = Date.now() - t;
    if (diff < 60000) return this.t('just_now') as unknown as string;
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return mins + 'm';
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h';
    const days = Math.floor(hrs / 24);
    return days + 'd';
  }
}
