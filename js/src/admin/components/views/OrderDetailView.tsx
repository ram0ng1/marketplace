import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';

interface Attrs {
  orderId: number;
  page: any;
}

export default class OrderDetailView {
  order: any = null;
  loading = true;
  saving = false;

  oninit(vnode: { attrs: Attrs }) {
    this.load(vnode.attrs.orderId);
  }

  async load(id: number) {
    const r = await api('GET', `/marketplace/admin/orders/${id}`);
    this.order = r.data;
    this.loading = false;
    m.redraw();
  }

  async save() {
    this.saving = true;
    try {
      await api('PATCH', `/marketplace/admin/orders/${this.order.id}`, {
        status: this.order.status,
        payment_status: this.order.payment_status,
      });
      app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.admin.orders.saved'));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.' + k, vars);
  }

  async adjustDownload(itemId: number, action: 'grant' | 'reset' | 'set_limit' | 'unlimited', extra: any = {}) {
    try {
      const r = await api('PATCH', `/marketplace/admin/order-items/${itemId}/download`, { action, ...extra });
      const item = this.order.items.find((i: any) => i.id === itemId);
      if (item && r.data) {
        item.download_count = r.data.download_count;
        item.download_limit = r.data.download_limit;
      }
      app.alerts.show({ type: 'success' }, this.t('orders.download_saved'));
    } catch (e: any) {
      const err = e?.response?.error ?? 'generic';
      app.alerts.show({ type: 'error' }, this.t('orders.download_error_' + err, { fallback: 'Erro' }));
    } finally {
      m.redraw();
    }
  }

  view() {
    if (this.loading || !this.order) return <LoadingIndicator />;
    const o = this.order;
    const base    = app.route('extension', { id: 'ramon-marketplace' });
    const baseAbs = app.forum.attribute('baseUrl') + '/admin' + base;
    return (
      <div className="MarketplaceAdmin-orderDetail">
        <p>
          <a
            href={baseAbs + '?tab=orders'}
            onclick={(e: MouseEvent) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              m.route.set(base + '?tab=orders');
            }}
          >
            ← {this.t('orders.title')}
          </a>
        </p>
        <h2>#{o.id} — {o.reference}</h2>
        <p className="helpText">
          {o.created_at && new Date(o.created_at).toLocaleString()}
          {o.paid_at && <span> · {this.t('orders.paid_at')}: {new Date(o.paid_at).toLocaleString()}</span>}
        </p>

        <div className="MarketplaceAdmin-row2">
          <div className="Form-group">
            <label>{this.t('orders.status')}</label>
            <select
              className="FormControl"
              value={o.status}
              onchange={(e: Event) => (o.status = (e.target as HTMLSelectElement).value)}
            >
              {['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="Form-group">
            <label>{this.t('orders.payment')}</label>
            <select
              className="FormControl"
              value={o.payment_status}
              onchange={(e: Event) => (o.payment_status = (e.target as HTMLSelectElement).value)}
            >
              {['pending', 'paid', 'failed', 'refunded'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <Button className="Button Button--primary" loading={this.saving} onclick={() => this.save()}>
          {this.t('orders.update')}
        </Button>

        <h3>{this.t('orders.items')}</h3>
        <table className="MarketplaceAdmin-table">
          <thead>
            <tr>
              <th>{this.t('orders.item_product')}</th>
              <th>{this.t('orders.item_qty')}</th>
              <th>{this.t('orders.item_price')}</th>
              <th>{this.t('orders.item_total')}</th>
              <th>{this.t('orders.item_downloads')}</th>
            </tr>
          </thead>
          <tbody>
            {o.items.map((it: any) => (
              <tr key={it.id}>
                <td>
                  {it.product_name}
                  <small style={{ display: 'block', color: 'var(--mp-muted)' }}>{it.product_type}</small>
                </td>
                <td>{it.quantity}</td>
                <td>{formatMoney(it.price)}</td>
                <td>{formatMoney(it.price * it.quantity)}</td>
                <td>{it.product_type === 'digital' ? this.renderDownloadControls(it) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3>{this.t('orders.customer')}</h3>
        <address>
          {o.full_name}<br />
          {o.email}<br />
          {o.phone}<br />
          {o.address1 && (
            <>
              {o.address1}{o.address2 ? ', ' + o.address2 : ''}<br />
              {o.city} {o.postcode}<br />
              {o.country}
            </>
          )}
        </address>

        <h3>{this.t('orders.totals')}</h3>
        <p>
          Subtotal: {formatMoney(o.subtotal)} · Shipping: {formatMoney(o.shipping_cost)} ·
          <strong> Total: {formatMoney(o.total)}</strong>
        </p>
      </div>
    );
  }

  renderDownloadControls(it: any) {
    const unlimited = it.download_limit === 0;
    const exhausted = !unlimited && it.download_count >= it.download_limit;
    return (
      <div className="MarketplaceAdmin-downloadCell">
        <div className="MarketplaceAdmin-downloadStatus">
          <strong>{it.download_count}</strong>
          <span style={{ color: 'var(--mp-muted)' }}>/</span>
          <span>{unlimited ? '∞' : it.download_limit}</span>
          {exhausted && (
            <span className="MarketplaceBadge MarketplaceBadge--disabled" style={{ marginLeft: 6 }}>
              {this.t('orders.download_exhausted')}
            </span>
          )}
        </div>
        <div className="MarketplaceAdmin-downloadActions">
          <button
            type="button"
            className="Button Button--text"
            title={this.t('orders.download_grant') as string}
            onclick={() => {
              const n = parseInt(prompt(this.t('orders.download_grant_prompt') as string, '1') || '0', 10);
              if (n > 0) this.adjustDownload(it.id, 'grant', { amount: n });
            }}
          >
            <i className="fas fa-plus-circle" /> {this.t('orders.download_grant')}
          </button>
          <button
            type="button"
            className="Button Button--text"
            title={this.t('orders.download_reset') as string}
            onclick={() => {
              if (window.confirm(this.t('orders.download_reset_confirm') as string))
                this.adjustDownload(it.id, 'reset');
            }}
          >
            <i className="fas fa-undo" /> {this.t('orders.download_reset')}
          </button>
          {unlimited ? (
            <button
              type="button"
              className="Button Button--text"
              onclick={() => {
                const n = parseInt(prompt(this.t('orders.download_set_prompt') as string, '5') || '0', 10);
                if (n >= 0) this.adjustDownload(it.id, 'set_limit', { limit: n });
              }}
            >
              <i className="fas fa-sliders-h" /> {this.t('orders.download_set_limit')}
            </button>
          ) : (
            <button
              type="button"
              className="Button Button--text"
              onclick={() => {
                if (window.confirm(this.t('orders.download_unlimited_confirm') as string))
                  this.adjustDownload(it.id, 'unlimited');
              }}
            >
              <i className="fas fa-infinity" /> {this.t('orders.download_unlimited')}
            </button>
          )}
        </div>
      </div>
    );
  }
}
