import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';

interface Attrs {
  productId: number;
  productName: string;
  packageName: string;
  onBack: () => void;
}

export default class PackageAccessView {
  attrs!: Attrs;
  data: any = null;
  loading = true;

  oninit(vnode: { attrs: Attrs }) {
    this.attrs = vnode.attrs;
    this.load();
  }

  async load() {
    this.loading = true;
    const r = await api('GET', `/marketplace/admin/products/${this.attrs.productId}/access`);
    this.data = r.data;
    this.loading = false;
    m.redraw();
  }

  t(k: string) {
    return app.translator.trans('ramon-marketplace.admin.packages.' + k);
  }

  async cancelSub(subId: number, mode: 'now' | 'end_of_period') {
    const ok = await confirmAsync({
      title: (app.translator.trans('ramon-marketplace.admin.subscriptions.cancel_title') as unknown as string) || 'Cancelar assinatura',
      message: (mode === 'now'
        ? app.translator.trans('ramon-marketplace.admin.subscriptions.confirm_cancel_now')
        : app.translator.trans('ramon-marketplace.admin.subscriptions.confirm_cancel_eop')) as unknown as string,
      confirmLabel: (app.translator.trans('ramon-marketplace.admin.subscriptions.cancel_action') as unknown as string) || 'Cancelar',
      danger: mode === 'now',
    });
    if (!ok) return;
    try {
      const r = await api('DELETE', `/marketplace/admin/subscriptions/${subId}`, { mode });
      const row = this.data.subscriptions.find((s: any) => s.subscription_id === subId);
      if (row) Object.assign(row, { status: r.data.status, cancel_at_period_end: r.data.cancel_at_period_end });
      app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.admin.subscriptions.cancelled'));
    } catch {
      app.alerts.show({ type: 'error' }, app.translator.trans('ramon-marketplace.admin.subscriptions.cancel_error'));
    }
    m.redraw();
  }

  view() {
    if (this.loading || !this.data) return <Skeleton variant="table" rows={5} />;
    const { product, one_time, subscriptions } = this.data;

    return (
      <>
        <div className="MarketplaceAdmin-header">
          <h2>
            <button
              type="button"
              className="Button Button--text"
              onclick={() => this.attrs.onBack()}
              style={{ marginRight: 8, color: 'var(--mp-muted)' }}
            >
              <i className="fas fa-arrow-left" />
            </button>
            {product.name}
            <small style={{ color: 'var(--mp-muted)', fontSize: 14, fontWeight: 400, marginLeft: 8 }}>
              <code>{product.package_name}</code>
            </small>
          </h2>
        </div>

        <section style={{ marginBottom: 24 }}>
          <h3>
            {this.t('subscriptions_tab')} ({subscriptions.length})
          </h3>
          {subscriptions.length === 0 ? (
            <p className="helpText">{this.t('no_subs')}</p>
          ) : (
            <table className="MarketplaceAdmin-table">
              <thead>
                <tr>
                  <th>{this.t('user')}</th>
                  <th>{this.t('status')}</th>
                  <th>{this.t('started_at')}</th>
                  <th>{this.t('ends_at')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {subscriptions.map((s: any) => (
                  <tr key={s.subscription_id}>
                    <td>
                      <strong>{s.username}</strong>
                      <br />
                      <small style={{ color: 'var(--mp-muted)' }}>{s.email}</small>
                    </td>
                    <td>
                      <span className={`MarketplaceBadge MarketplaceBadge--${this.statusClass(s.status)}`}>{s.status}</span>
                      {s.cancel_at_period_end && (
                        <small style={{ display: 'block', color: 'var(--mp-warning)', marginTop: 2 }}>
                          {app.translator.trans('ramon-marketplace.admin.subscriptions.ends_after_period')}
                        </small>
                      )}
                    </td>
                    <td>{s.started_at ? new Date(s.started_at).toLocaleDateString() : '-'}</td>
                    <td>
                      {s.ended_at ? (
                        <span style={{ color: 'var(--mp-muted)' }}>{new Date(s.ended_at).toLocaleDateString()}</span>
                      ) : s.ends_at ? (
                        new Date(s.ends_at).toLocaleDateString()
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      {s.can_cancel && !s.cancel_at_period_end && (
                        <button type="button" className="Button Button--text" onclick={() => this.cancelSub(s.subscription_id, 'end_of_period')}>
                          <i className="fas fa-hourglass-end" /> {this.t('cancel_eop')}
                        </button>
                      )}
                      {s.can_cancel && (
                        <button
                          type="button"
                          className="Button Button--text"
                          style={{ color: 'var(--mp-danger)' }}
                          onclick={() => this.cancelSub(s.subscription_id, 'now')}
                        >
                          <i className="fas fa-ban" /> {this.t('cancel_now')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section>
          <h3>
            {this.t('one_time_tab')} ({one_time.length})
          </h3>
          {one_time.length === 0 ? (
            <p className="helpText">{this.t('no_one_time')}</p>
          ) : (
            <table className="MarketplaceAdmin-table">
              <thead>
                <tr>
                  <th>{this.t('user')}</th>
                  <th>{this.t('order')}</th>
                  <th>{this.t('purchased_at')}</th>
                </tr>
              </thead>
              <tbody>
                {one_time.map((o: any, i: number) => (
                  <tr key={i}>
                    <td>
                      <strong>{o.username}</strong>
                      <br />
                      <small style={{ color: 'var(--mp-muted)' }}>{o.email}</small>
                    </td>
                    <td>
                      <code>{o.order_ref}</code>
                    </td>
                    <td>{o.started_at ? new Date(o.started_at).toLocaleDateString() : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </>
    );
  }

  statusClass(s: string): string {
    switch (s) {
      case 'active':
      case 'trialing':
        return 'paid';
      case 'past_due':
      case 'unpaid':
      case 'incomplete':
        return 'pending';
      default:
        return 'cancelled';
    }
  }
}
