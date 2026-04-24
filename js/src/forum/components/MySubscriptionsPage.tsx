import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';

export default class MySubscriptionsPage extends Page {
  subs: any[] = [];
  loading = true;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplaceSubscriptionsPage';
    if (!app.session.user) { m.route.set('/'); return; }
    this.load();
  }

  async load() {
    const r = await api('GET', '/marketplace/my/subscriptions');
    this.subs = r.data ?? [];
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) { return app.translator.trans('ramon-marketplace.forum.subscriptions.' + k, vars); }

  async regenerateLicense(sub: any) {
    if (!window.confirm(this.t('regenerate_confirm') as string)) return;
    try {
      const r = await api('POST', `/marketplace/licenses/subscription/${sub.id}/regenerate`);
      sub.license_key = r.data.license_key;
      sub.license_revoked_at = null;
      sub.can_regenerate = false;
      app.alerts.show({ type: 'success' }, this.t('regenerated'));
    } catch (e: any) {
      const code = e?.response?.error ?? 'regenerate_error';
      app.alerts.show({ type: 'error' }, this.t(code));
    }
    m.redraw();
  }

  async cancel(sub: any, immediate = false) {
    const key = immediate ? 'confirm_cancel_immediate' : 'confirm_cancel';
    if (!window.confirm(this.t(key) as string)) return;
    try {
      const r = await api('DELETE', `/marketplace/my/subscriptions/${sub.id}`, { immediate });
      Object.assign(sub, r.data);
      app.alerts.show({ type: 'success' }, this.t('cancelled'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('cancel_error'));
    }
    m.redraw();
  }

  view() {
    return (
      <div className="container MarketplaceSubscriptions">
        <header className="MarketplaceSubscriptions-header">
          <h1>{this.t('title')}</h1>
          <p>{this.t('subtitle')}</p>
        </header>

        {this.loading ? (
          <LoadingIndicator />
        ) : this.subs.length === 0 ? (
          <div className="MarketplaceSubscriptions-empty">
            <i className="fas fa-sync-alt" />
            <p>{this.t('empty')}</p>
            <a className="Button Button--primary" href={app.route('marketplace.shop')} config={m.route.link}>
              {this.t('go_shop') || 'Ir à loja'}
            </a>
          </div>
        ) : (
          <ul className="MarketplaceSubscriptions-list">
            {this.subs.map((s) => this.renderItem(s))}
          </ul>
        )}
      </div>
    );
  }

  renderItem(s: any) {
    const active = ['active', 'trialing', 'past_due'].includes(s.status);
    const endDate = s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : null;
    return (
      <li className="MarketplaceSubscriptions-item" key={s.id}>
        <div className="main">
          <div className="info">
            <div className="title">
              <strong>{s.product_name}</strong>
              {s.package_name && <code>{s.package_name}</code>}
            </div>
            <div className="meta">
              <span>{formatMoney(s.price)} / {s.billing_cycle === 'yearly' ? this.t('per_year') : this.t('per_month')}</span>
            </div>
          </div>
          <div className="status">
            <span className={`MarketplaceBadge MarketplaceBadge--${this.statusClass(s.status)}`}>
              {this.t('status_' + s.status) || s.status}
            </span>
            {s.cancel_at_period_end && (
              <small>{this.t('ends_on', { date: endDate })}</small>
            )}
            {!s.cancel_at_period_end && active && endDate && (
              <small>{this.t('renews_on', { date: endDate })}</small>
            )}
          </div>
        </div>
        {s.license_revoked_at && s.can_regenerate && (
          <div className="actions actions--warn">
            <div className="warn-text">
              <i className="fas fa-exclamation-triangle" />
              <span>{this.t('license_revoked_notice')}</span>
            </div>
            <button
              type="button"
              className="Button Button--primary"
              onclick={() => this.regenerateLicense(s)}
            >
              <i className="fas fa-sync-alt" /> {this.t('regenerate')}
            </button>
          </div>
        )}
        {active && !s.cancel_at_period_end && (
          <div className="actions">
            <button
              type="button"
              className="Button Button--text"
              onclick={() => this.cancel(s, false)}
            >
              {this.t('cancel_at_period_end')}
            </button>
          </div>
        )}
      </li>
    );
  }

  statusClass(s: string): string {
    switch (s) {
      case 'active':
      case 'trialing':  return 'paid';
      case 'past_due':
      case 'unpaid':
      case 'incomplete': return 'pending';
      default: return 'cancelled';
    }
  }
}
