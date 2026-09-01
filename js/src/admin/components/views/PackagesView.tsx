import app from 'flarum/admin/app';
import { composerRequire, copyCommand, copyValue } from '../../../common/utils/clipboard';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';
import PackageAccessView from './PackageAccessView';
import LicensesView from './LicensesView';

interface Attrs {
  page: any;
}

export default class PackagesView {
  attrs!: Attrs;
  packages: any[] = [];
  loading = true;
  error: string | null = null;
  search = '';
  billingCycle = '';
  showing: any | null = null; // package currently expanded in access view
  // Sub-tab dentro de Pacotes Composer: agrupa "Pacotes" + "Licenças"
  // (licenças são metadados dos pacotes — fica natural junto).
  subTab: 'packages' | 'licenses' = 'packages';
  private searchTimer: any = null;

  oninit(vnode: any) {
    this.attrs = vnode.attrs;
    // Aceita 2 caminhos de URL pra abrir na aba Licenças:
    //   - ?tab=packages&sub=licenses (forma nova/canônica)
    //   - ?tab=licenses              (forma legada — bookmarks antigos)
    const sub = m.route.param('sub');
    const tab = m.route.param('tab');
    if (sub === 'licenses' || tab === 'licenses') this.subTab = 'licenses';
    if (this.subTab === 'packages') this.load();
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.billingCycle) params.set('billing_cycle', this.billingCycle);
    try {
      const r = await api('GET', '/marketplace/admin/packages?' + params.toString());
      this.packages = r.data ?? [];
    } catch (e: any) {
      this.packages = [];
      this.error = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.packages.' + k, vars);
  }

  composerUrl(): string {
    return (app.forum.attribute('baseUrl') as string).replace(/\/$/, '') + '/api/marketplace/composer';
  }

  /** ClickFix: URL do endpoint é valor opaco de uma linha; `require` é comando. */
  async copy(text: string) {
    const ok = await copyValue(text);
    app.alerts.show(
      { type: ok ? 'success' : 'error' },
      ok ? this.t('copied') || 'Copiado' : this.t('copy_refused') || 'Nada copiado: conteúdo suspeito.'
    );
  }

  async copyRequire(packageName: string) {
    const ok = await copyCommand(composerRequire(packageName));
    app.alerts.show(
      { type: ok ? 'success' : 'error' },
      ok ? this.t('copied') || 'Copiado' : this.t('copy_refused') || 'Nada copiado: nome de pacote inválido.'
    );
  }

  switchSubTab(sub: 'packages' | 'licenses') {
    if (this.subTab === sub) return;
    this.subTab = sub;
    // Atualiza URL pra permitir bookmark/refresh manter a tab ativa.
    const base = app.route('extension', { id: 'ramon-marketplace' });
    const url = base + '?tab=packages' + (sub === 'licenses' ? '&sub=licenses' : '');
    m.route.set(url, null, { replace: true });
    if (sub === 'packages') this.load();
    m.redraw();
  }

  renderSubNav() {
    return (
      <div className="MpSubNav">
        <button type="button" class={'MpSubNav-tab ' + (this.subTab === 'packages' ? 'is-active' : '')} onclick={() => this.switchSubTab('packages')}>
          <i class="fab fa-php" /> {this.t('subnav_packages') || 'Pacotes'}
        </button>
        <button type="button" class={'MpSubNav-tab ' + (this.subTab === 'licenses' ? 'is-active' : '')} onclick={() => this.switchSubTab('licenses')}>
          <i class="fas fa-key" /> {this.t('subnav_licenses') || 'Licenças'}
        </button>
      </div>
    );
  }

  view() {
    if (this.showing) {
      return (
        <PackageAccessView
          productId={this.showing.id}
          productName={this.showing.product_name}
          packageName={this.showing.package_name}
          onBack={() => {
            this.showing = null;
            this.load();
          }}
        />
      );
    }

    // Sub-tab: Licenças → delega pro componente original
    if (this.subTab === 'licenses') {
      return (
        <>
          {this.renderSubNav()}
          <LicensesView page={this.attrs.page} />
        </>
      );
    }

    return (
      <>
        {this.renderSubNav()}
        <div className="MarketplaceAdmin-header">
          <h2>{this.t('title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <select
              className="FormControl"
              value={this.billingCycle}
              onchange={(e: Event) => {
                this.billingCycle = (e.target as HTMLSelectElement).value;
                this.load();
              }}
            >
              <option value="">{this.t('all_cycles')}</option>
              <option value="one_time">{this.t('billing_one_time') || 'Compra única'}</option>
              <option value="monthly">{this.t('billing_monthly') || 'Mensal'}</option>
              <option value="yearly">{this.t('billing_yearly') || 'Anual'}</option>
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

        <div className="MarketplaceAdmin-packagesHeader">
          <div>
            <strong>{this.t('endpoint')}</strong>
            <code>{this.composerUrl()}</code>
          </div>
          <Button className="Button" icon="fas fa-copy" onclick={() => this.copy(this.composerUrl())}>
            {this.t('copy') || 'Copiar'}
          </Button>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.error ? (
          <EmptyState
            icon="fa-exclamation-triangle"
            title={(this.t('load_error') as unknown as string) || 'Falha ao carregar pacotes.'}
            cta={{
              label: (this.t('retry') as unknown as string) || 'Tentar novamente',
              icon: 'fa-sync-alt',
              onclick: () => this.load(),
            }}
          />
        ) : this.packages.length === 0 ? (
          <EmptyState icon="fab fa-php" title={this.t('empty') as unknown as string} description={this.t('empty_hint') as unknown as string} />
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('package')}</th>
                <th>{this.t('cycle')}</th>
                <th>{this.t('price')}</th>
                <th>{this.t('version')}</th>
                <th>{this.t('active_subs')}</th>
                <th>{this.t('one_time_buyers')}</th>
                <th>{this.t('revenue')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.packages.map((p) => (
                <tr key={p.id} className={p.active ? '' : 'is-inactive'}>
                  <td>
                    <code className="MarketplaceAdmin-packageName">{p.package_name}</code>
                    <br />
                    <small style={{ color: 'var(--mp-muted)' }}>{p.product_name}</small>
                    {!p.active && (
                      <span className="MarketplaceBadge MarketplaceBadge--disabled" style={{ marginLeft: 6 }}>
                        {this.t('inactive')}
                      </span>
                    )}
                    {!p.has_file && (
                      <span className="MarketplaceBadge" style={{ marginLeft: 6, background: 'var(--mp-warning-soft)', color: 'var(--mp-warning)' }}>
                        {this.t('no_file')}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={'MarketplaceBadge MarketplaceBadge--' + this.cycleClass(p.billing_cycle)}>
                      {this.cycleLabel(p.billing_cycle)}
                    </span>
                  </td>
                  <td>{formatMoney(p.price)}</td>
                  <td>{p.version ? <code style={{ fontSize: 11 }}>{p.version}</code> : '-'}</td>
                  <td>
                    {p.billing_cycle === 'one_time' ? (
                      '-'
                    ) : (
                      <>
                        <strong>{p.subs.active}</strong>
                        {p.subs.past_due > 0 && (
                          <span style={{ color: 'var(--mp-warning)', marginLeft: 4 }} title={this.t('past_due') as unknown as string}>
                            +{p.subs.past_due}
                          </span>
                        )}
                      </>
                    )}
                  </td>
                  <td>{p.one_time_buyers || '-'}</td>
                  <td>{p.one_time_revenue > 0 ? formatMoney(p.one_time_revenue) : '-'}</td>
                  <td>
                    <button
                      type="button"
                      className="Button Button--text"
                      onclick={() => (this.showing = p)}
                      title={this.t('view_access') as unknown as string}
                    >
                      <i className="fas fa-users" /> {this.t('view_access')}
                    </button>
                    <button
                      type="button"
                      className="Button Button--text"
                      onclick={() => this.copyRequire(p.package_name)}
                      title={this.t('copy_require') as unknown as string}
                    >
                      <i className="fas fa-terminal" />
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

  cycleLabel(c: string): string {
    switch (c) {
      case 'monthly':
        return (this.t('billing_monthly') as unknown as string) || 'Mensal';
      case 'yearly':
        return (this.t('billing_yearly') as unknown as string) || 'Anual';
      default:
        return (this.t('billing_one_time') as unknown as string) || 'Única';
    }
  }

  cycleClass(c: string): string {
    switch (c) {
      case 'monthly':
      case 'yearly':
        return 'digital';
      default:
        return 'physical';
    }
  }
}
