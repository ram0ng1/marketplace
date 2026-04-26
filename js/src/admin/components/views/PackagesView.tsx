import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';
import PackageAccessView from './PackageAccessView';

interface Attrs { page: any }

export default class PackagesView {
  packages: any[] = [];
  loading = true;
  search = '';
  billingCycle = '';
  showing: any | null = null; // package currently expanded in access view
  private searchTimer: any = null;

  oninit() { this.load(); }

  async load() {
    this.loading = true;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.billingCycle) params.set('billing_cycle', this.billingCycle);
    const r = await api('GET', '/marketplace/admin/packages?' + params.toString());
    this.packages = r.data ?? [];
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) { return app.translator.trans('ramon-marketplace.admin.packages.' + k, vars); }

  composerUrl(): string {
    return app.forum.attribute('baseUrl').replace(/\/$/, '') + '/api/marketplace/composer';
  }

  copy(text: string) {
    navigator.clipboard?.writeText(text);
    app.alerts.show({ type: 'success' }, this.t('copied') || 'Copiado');
  }

  view() {
    if (this.showing) {
      return (
        <PackageAccessView
          productId={this.showing.id}
          productName={this.showing.product_name}
          packageName={this.showing.package_name}
          onBack={() => { this.showing = null; this.load(); }}
        />
      );
    }

    return (
      <>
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
          <LoadingIndicator />
        ) : this.packages.length === 0 ? (
          <div className="MarketplaceAdmin-emptyHint">
            <i className="fab fa-php" />
            <p>{this.t('empty')}</p>
            <small className="helpText">{this.t('empty_hint')}</small>
          </div>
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
                  <td>
                    {p.version ? <code style={{ fontSize: 11 }}>{p.version}</code> : '—'}
                  </td>
                  <td>
                    {p.billing_cycle === 'one_time' ? (
                      '—'
                    ) : (
                      <>
                        <strong>{p.subs.active}</strong>
                        {p.subs.past_due > 0 && (
                          <span style={{ color: 'var(--mp-warning)', marginLeft: 4 }} title={this.t('past_due') as string}>
                            +{p.subs.past_due}
                          </span>
                        )}
                      </>
                    )}
                  </td>
                  <td>{p.one_time_buyers || '—'}</td>
                  <td>{p.one_time_revenue > 0 ? formatMoney(p.one_time_revenue) : '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="Button Button--text"
                      onclick={() => (this.showing = p)}
                      title={this.t('view_access') as string}
                    >
                      <i className="fas fa-users" /> {this.t('view_access')}
                    </button>
                    <button
                      type="button"
                      className="Button Button--text"
                      onclick={() => this.copy(`composer require ${p.package_name}`)}
                      title={this.t('copy_require') as string}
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
      case 'monthly': return this.t('billing_monthly') as string || 'Mensal';
      case 'yearly':  return this.t('billing_yearly')  as string || 'Anual';
      default:        return this.t('billing_one_time') as string || 'Única';
    }
  }

  cycleClass(c: string): string {
    switch (c) {
      case 'monthly':
      case 'yearly':   return 'digital';
      default:         return 'physical';
    }
  }
}
