import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';
import { cartStore, CartState } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';

export default class CheckoutPage extends Page {
  unsub?: () => void;
  submitting = false;
  billing = {
    full_name: '',
    email: '',
    phone: '',
    address1: '',
    address2: '',
    city: '',
    postcode: '',
    country: '',
  };
  notes = '';

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplaceCheckoutPage';
    if (app.session.user) {
      this.billing.full_name = app.session.user.displayName();
      this.billing.email = app.session.user.email() || '';
    }
    this.unsub = cartStore.subscribe(() => m.redraw());
    cartStore.load();
  }

  onremove(vnode: any) {
    super.onremove(vnode);
    this.unsub?.();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  view() {
    const state: CartState = cartStore.get();
    const hasPhysical = state.items.some((i) => i.product?.type === 'physical');
    const subCycle = state.items.find((i) => i.product?.billing_cycle && i.product.billing_cycle !== 'one_time')?.product?.billing_cycle;

    return (
      <div className="container MarketplaceCheckout">
        <header className="MarketplaceCheckout-header">
          <h1>{this.t('checkout.title')}</h1>
          <p>{this.t('checkout.subtitle')}</p>
        </header>

        {state.loading ? (
          <LoadingIndicator />
        ) : state.items.length === 0 ? (
          <div className="MarketplaceCart-empty">
            <i className="fas fa-shopping-cart" />
            <p>{this.t('cart.empty')}</p>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="Button Button--primary">
              {this.t('cart.go_shop')}
            </a>
          </div>
        ) : (
          <form
            className="MarketplaceCheckout-form"
            onsubmit={(e: Event) => {
              e.preventDefault();
              this.submit();
            }}
          >
            <div className="MarketplaceCheckout-main">
              <section className="MarketplaceCheckout-section">
                <header>
                  <span className="num">1</span>
                  <h3>{this.t('checkout.contact')}</h3>
                </header>
                {this.field('full_name', true)}
                <div className="MarketplaceCheckout-row">
                  {this.field('email', true, 'email')}
                  {this.field('phone')}
                </div>
              </section>

              {hasPhysical && (
                <section className="MarketplaceCheckout-section">
                  <header>
                    <span className="num">2</span>
                    <h3>{this.t('checkout.shipping')}</h3>
                  </header>
                  {this.field('address1', true)}
                  {this.field('address2')}
                  <div className="MarketplaceCheckout-row">
                    {this.field('city', true)}
                    {this.field('postcode', true)}
                  </div>
                  {this.field('country', true)}
                </section>
              )}

              <section className="MarketplaceCheckout-section">
                <header>
                  <span className="num">{hasPhysical ? '3' : '2'}</span>
                  <h3>{this.t('checkout.notes')}</h3>
                </header>
                <textarea
                  className="FormControl"
                  rows="3"
                  placeholder={this.t('checkout.notes_placeholder') as string}
                  value={this.notes}
                  oninput={(e: InputEvent) => (this.notes = (e.target as HTMLTextAreaElement).value)}
                />
              </section>
            </div>

            <aside className="MarketplaceCheckout-summary">
              <h3>{this.t('checkout.summary')}</h3>
              <ul>
                {state.items.map((it) => (
                  <li key={it.id}>
                    <span className="name">
                      {it.product?.name} <small style={{ color: 'var(--mp-muted)' }}>× {it.quantity}</small>
                    </span>
                    <strong>{formatMoney((it.product?.price ?? 0) * it.quantity)}</strong>
                  </li>
                ))}
              </ul>
              <div className="MarketplaceCheckout-summary-totals">
                <div>
                  <span>{this.t('cart.subtotal')}</span>
                  <strong>{formatMoney(state.totals.subtotal)}</strong>
                </div>
                <div>
                  <span>{this.t('cart.shipping')}</span>
                  <strong>
                    {state.totals.shipping === 0
                      ? <span style={{ color: 'var(--mp-success)' }}>{this.t('cart.free') || 'Grátis'}</span>
                      : formatMoney(state.totals.shipping)}
                  </strong>
                </div>
                <div className="MarketplaceCheckout-summary-total">
                  <span>{this.t('cart.total')}</span>
                  <strong>{formatMoney(state.totals.total)}</strong>
                </div>
              </div>
              {subCycle && (
                <div className="MarketplaceCheckout-subNotice">
                  <i className="fas fa-sync-alt" />
                  <div>
                    <strong>{this.t('checkout.subscription_notice')}</strong>
                    <small>
                      {subCycle === 'yearly'
                        ? this.t('checkout.subscription_yearly_hint')
                        : this.t('checkout.subscription_monthly_hint')}
                    </small>
                  </div>
                </div>
              )}
              <Button
                type="submit"
                className="Button Button--primary Button--block MarketplaceCheckout-summary-pay"
                loading={this.submitting}
              >
                <i className="fas fa-lock" />{' '}
                {subCycle ? this.t('checkout.subscribe') : this.t('checkout.pay')}
              </Button>
              <div className="MarketplaceCheckout-summary-secure">
                <i className="fas fa-shield-alt" /> {this.t('checkout.secure')}
              </div>
            </aside>
          </form>
        )}
      </div>
    );
  }

  field(name: keyof CheckoutPage['billing'], required = false, type = 'text') {
    return (
      <div className="Form-group">
        <label>{this.t('checkout.field.' + name)}</label>
        <input
          className="FormControl"
          type={type}
          required={required}
          value={this.billing[name]}
          oninput={(e: InputEvent) => (this.billing[name] = (e.target as HTMLInputElement).value)}
        />
      </div>
    );
  }

  async submit() {
    if (this.submitting) return;
    this.submitting = true;
    try {
      const r = await api('POST', '/marketplace/checkout', {
        billing: this.billing,
        notes: this.notes,
      });
      if (r.data?.stripe_url) {
        window.location.href = r.data.stripe_url;
        return;
      }
      if (r.data?.redirect) {
        m.route.set(r.data.redirect);
      }
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      app.alerts.show(
        { type: 'error' },
        this.t('checkout.error.' + err, {
          fallback: this.t('checkout.error.generic'),
        })
      );
    } finally {
      this.submitting = false;
      m.redraw();
    }
  }
}
