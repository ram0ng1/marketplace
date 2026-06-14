import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';

declare const m: any;

type Seller = {
  id: number;
  store_name: string;
  store_slug: string;
  status: 'pending' | 'active' | 'suspended';
  verified: boolean;
  connected: boolean;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  commission_rate: number | null;
  rating_avg: number;
  rating_count: number;
  products_count: number;
  user: { id: number; username: string; display_name: string } | null;
};

/**
 * Admin de vendedores: aprova/suspende lojas e define o override de comissão.
 * É o portão de qualidade da F0 — a loja nasce `pending` e só fica pública
 * depois que o admin aprova aqui. As contas Stripe (coluna "Conectado")
 * chegam na F1.
 */
export default class SellersView {
  sellers: Seller[] = [];
  loading = true;
  statusFilter = '';
  savingId: number | null = null;

  oninit() {
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.sellers.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const q = this.statusFilter ? '?status=' + this.statusFilter : '';
      const r = await api('GET', '/marketplace/admin/sellers' + q);
      this.sellers = r.data ?? [];
    } catch (e) {
      this.sellers = [];
      app.alerts.show({ type: 'error' }, this.t('load_failed'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async patch(s: Seller, body: any) {
    this.savingId = s.id;
    m.redraw();
    try {
      const r = await api('PATCH', `/marketplace/admin/sellers/${s.id}`, body);
      Object.assign(s, r.data ?? {});
      app.alerts.show({ type: 'success' }, this.t('saved'));
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    } finally {
      this.savingId = null;
      m.redraw();
    }
  }

  saveCommission(s: Seller, raw: string) {
    const trimmed = raw.trim();
    this.patch(s, { commission_rate: trimmed === '' ? null : Number(trimmed) });
  }

  statusBadge(status: string) {
    return <span className={'MarketplaceBadge MarketplaceBadge--' + status}>{this.t('status_' + status)}</span>;
  }

  rowActions(s: Seller) {
    const busy = this.savingId === s.id;
    return (
      <>
        {s.status !== 'active' && (
          <Button className="Button Button--primary Button--small" loading={busy} onclick={() => this.patch(s, { status: 'active' })}>
            {s.status === 'suspended' ? this.t('reactivate') : this.t('approve')}
          </Button>
        )}
        {s.status === 'active' && (
          <Button className="Button Button--danger Button--small" loading={busy} onclick={() => this.patch(s, { status: 'suspended' })}>
            {this.t('suspend')}
          </Button>
        )}
      </>
    );
  }

  view() {
    return (
      <>
        <h2>{this.t('title')}</h2>
        <p className="MarketplaceAdmin-help">{this.t('intro')}</p>

        <div className="MarketplaceAdmin-newCategory">
          <select
            className="FormControl"
            value={this.statusFilter}
            onchange={(e: Event) => {
              this.statusFilter = (e.target as HTMLSelectElement).value;
              this.load();
            }}
          >
            <option value="">{this.t('filter_all')}</option>
            <option value="pending">{this.t('status_pending')}</option>
            <option value="active">{this.t('status_active')}</option>
            <option value="suspended">{this.t('status_suspended')}</option>
          </select>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.sellers.length === 0 ? (
          <p className="MarketplaceAdmin-empty">{this.t('empty')}</p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('col_store')}</th>
                <th>{this.t('col_owner')}</th>
                <th>{this.t('col_products')}</th>
                <th>{this.t('col_connected')}</th>
                <th>{this.t('col_status')}</th>
                <th>{this.t('col_verified')}</th>
                <th>{this.t('col_commission')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.sellers.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.store_name}</strong>
                    <br />
                    <small className="MarketplaceAdmin-muted">/{s.store_slug}</small>
                  </td>
                  <td>{s.user ? s.user.display_name || s.user.username : '-'}</td>
                  <td>{s.products_count}</td>
                  <td>
                    {s.connected ? (
                      <span title={this.t('payouts_' + (s.payouts_enabled ? 'on' : 'off')) as unknown as string}>
                        <i className={'fas ' + (s.payouts_enabled ? 'fa-check-circle' : 'fa-clock')} /> {this.t('connected_yes')}
                      </span>
                    ) : (
                      <span className="MarketplaceAdmin-muted">{this.t('connected_no')}</span>
                    )}
                  </td>
                  <td>{this.statusBadge(s.status)}</td>
                  <td>
                    <Button
                      className={'Button Button--small ' + (s.verified ? 'Button--primary' : '')}
                      loading={this.savingId === s.id}
                      icon={s.verified ? 'fas fa-certificate' : 'far fa-circle'}
                      onclick={() => this.patch(s, { verified: !s.verified })}
                    >
                      {s.verified ? this.t('verified_yes') : this.t('verified_no')}
                    </Button>
                  </td>
                  <td>
                    <input
                      className="FormControl"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      style={{ maxWidth: 90 }}
                      placeholder={this.t('commission_global') as unknown as string}
                      value={s.commission_rate ?? ''}
                      onchange={(e: Event) => this.saveCommission(s, (e.target as HTMLInputElement).value)}
                    />
                  </td>
                  <td>{this.rowActions(s)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }
}
