import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';

declare const m: any;

type Payout = {
  id: number;
  order_id: number;
  order_reference: string | null;
  seller: { id: number; store_name: string } | null;
  amount: number;
  application_fee_amount: number;
  currency: string;
  status: string;
  release_at: string | null;
  stripe_transfer_id: string | null;
  created_at: string | null;
};

/**
 * Ledger de repasses do admin: lista os Transfers por (pedido, vendedor) com
 * status, e permite reprocessar repasses retidos/falhos.
 */
export default class PayoutsView {
  payouts: Payout[] = [];
  loading = true;
  statusFilter = '';
  retryingId: number | null = null;

  oninit() {
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.payouts.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const q = this.statusFilter ? '?status=' + this.statusFilter : '';
      const r = await api('GET', '/marketplace/admin/payouts' + q);
      this.payouts = r.data ?? [];
    } catch (e) {
      this.payouts = [];
      app.alerts.show({ type: 'error' }, this.t('load_failed'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async retry(p: Payout) {
    this.retryingId = p.id;
    m.redraw();
    try {
      const r = await api('POST', `/marketplace/admin/payouts/${p.id}/retry`);
      Object.assign(p, r.data ?? {});
      app.alerts.show({ type: 'success' }, this.t('retried'));
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('retry_failed'));
    } finally {
      this.retryingId = null;
      m.redraw();
    }
  }

  money(v: number, currency: string) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency || 'BRL' }).format(v);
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
            {[
              <option key="__static" value="">
                {this.t('filter_all')}
              </option>,
              ...['held', 'paid', 'failed', 'reversed', 'cancelled'].map((s) => (
                <option key={s} value={s}>
                  {this.t('status_' + s)}
                </option>
              )),
            ]}
          </select>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.payouts.length === 0 ? (
          <p className="MarketplaceAdmin-empty">{this.t('empty')}</p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('col_order')}</th>
                <th>{this.t('col_seller')}</th>
                <th>{this.t('col_amount')}</th>
                <th>{this.t('col_fee')}</th>
                <th>{this.t('col_status')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.payouts.map((p) => (
                <tr key={p.id}>
                  <td>{p.order_reference || '#' + p.order_id}</td>
                  <td>{p.seller?.store_name || '-'}</td>
                  <td>{this.money(p.amount, p.currency)}</td>
                  <td>{this.money(p.application_fee_amount, p.currency)}</td>
                  <td>
                    <span
                      className={
                        'MarketplaceBadge MarketplaceBadge--' +
                        (p.status === 'paid'
                          ? 'paid'
                          : p.status === 'failed'
                            ? 'failed'
                            : p.status === 'reversed' || p.status === 'cancelled'
                              ? 'refunded'
                              : 'pending')
                      }
                    >
                      {this.t('status_' + p.status)}
                    </span>
                    {p.status === 'held' && p.release_at && (
                      <div className="MarketplaceAdmin-help">
                        {this.t('releases_on', { date: new Date(p.release_at).toLocaleDateString('pt-BR') })}
                      </div>
                    )}
                  </td>
                  <td>
                    {(p.status === 'held' || p.status === 'failed') && (
                      <Button className="Button Button--small" loading={this.retryingId === p.id} onclick={() => this.retry(p)}>
                        {this.t('retry')}
                      </Button>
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
}
