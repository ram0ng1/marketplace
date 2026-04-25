import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';
import { cartStore, CartState } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';

declare const m: any;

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
    this.bodyClass = 'MarketplacePage MpCheckout-body';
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
      <div className="MpCheckout">
        <header className="MpCheckout-header">
          <div className="MpCheckout-headerTitle">
            <h1>{this.t('checkout.title')}</h1>
          </div>
          <a
            href={app.route('marketplace.cart')}
            config={m.route.link}
            className="MpBtn MpBtn--ghost"
          >
            <i className="fas fa-chevron-left" /> {this.t('checkout.back_to_cart') || 'Voltar ao carrinho'}
          </a>
        </header>

        {state.loading ? (
          <LoadingIndicator />
        ) : state.items.length === 0 ? (
          <div className="MpCheckout-empty">
            <i className="fas fa-shopping-cart" />
            <p>{this.t('cart.empty')}</p>
            <a
              href={app.route('marketplace.shop')}
              config={m.route.link}
              className="MpBtn MpBtn--primary"
            >
              <i className="fas fa-store" /> {this.t('cart.go_shop') || 'Ir à loja'}
            </a>
          </div>
        ) : (
          <form
            className="MpCheckout-form"
            onsubmit={(e: Event) => {
              e.preventDefault();
              this.submit();
            }}
          >
            <main className="MpCheckout-main">
              <section className="MpCheckout-section">
                <header>
                  <span className="MpCheckout-num">1</span>
                  <h2>{this.t('checkout.contact')}</h2>
                </header>
                {this.field('full_name', true)}
                <div className="MpCheckout-row">
                  {this.field('email', true, 'email')}
                  {this.field('phone')}
                </div>
              </section>

              {hasPhysical && (
                <section className="MpCheckout-section">
                  <header>
                    <span className="MpCheckout-num">2</span>
                    <h2>{this.t('checkout.shipping')}</h2>
                  </header>
                  {this.field('address1', true)}
                  {this.field('address2')}
                  <div className="MpCheckout-row">
                    {this.field('city', true)}
                    {this.field('postcode', true)}
                  </div>
                  {this.field('country', true)}
                </section>
              )}

              <section className="MpCheckout-section">
                <header>
                  <span className="MpCheckout-num">{hasPhysical ? '3' : '2'}</span>
                  <h2>{this.t('checkout.notes')}</h2>
                </header>
                <textarea
                  className="MpCheckout-textarea"
                  rows="3"
                  placeholder={this.t('checkout.notes_placeholder') as string}
                  value={this.notes}
                  oninput={(e: InputEvent) => (this.notes = (e.target as HTMLTextAreaElement).value)}
                />
              </section>
            </main>

            <aside className="MpCheckout-side">
              <div className="MpCheckout-summary">
                <h3>{this.t('checkout.summary')}</h3>

                <ul className="MpCheckout-summary-items">
                  {state.items.map((it) => this.renderSummaryItem(it))}
                </ul>

                <div className="MpCheckout-summary-totals">
                  <div className="MpCheckout-summary-row">
                    <span>{this.t('cart.subtotal')}</span>
                    <strong>{formatMoney(state.totals.subtotal)}</strong>
                  </div>
                  {state.totals.shipping > 0 && (
                    <div className="MpCheckout-summary-row">
                      <span>{this.t('cart.shipping')}</span>
                      <strong>{formatMoney(state.totals.shipping)}</strong>
                    </div>
                  )}
                  <div className="MpCheckout-summary-row MpCheckout-summary-row--total">
                    <span>{this.t('cart.total')}</span>
                    <strong>{formatMoney(state.totals.total)}</strong>
                  </div>
                </div>

                {subCycle && (
                  <div className="MpCheckout-subNotice">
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
                  className="MpBtn MpBtn--primary MpCheckout-payBtn"
                  loading={this.submitting}
                >
                  <i className="fas fa-lock" />{' '}
                  {subCycle ? this.t('checkout.subscribe') : this.t('checkout.pay')}
                </Button>

                <div className="MpCheckout-secure">
                  <i className="fas fa-shield-alt" /> {this.t('checkout.secure')}
                </div>
              </div>
            </aside>
          </form>
        )}
      </div>
    );
  }

  renderSummaryItem(it: any) {
    const p = it.product;
    const cycle = p?.billing_cycle ?? 'one_time';
    const cycleLabel = cycle === 'monthly'
      ? (this.t('checkout.cycle_monthly') || 'Mensal')
      : cycle === 'yearly'
        ? (this.t('checkout.cycle_yearly') || 'Anual')
        : (this.t('checkout.cycle_one_time') || 'Único');
    const cycleIcon = cycle === 'one_time' ? 'fas fa-shopping-bag' : 'fas fa-sync-alt';
    const cycleCls  = cycle === 'one_time' ? '' : 'MpChip--sub';
    const isService = p?.type === 'service';

    return (
      <li key={it.id} className="MpCheckout-summary-item">
        <div className="MpCheckout-summary-item-img">
          {p?.image
            ? <img src={`/assets/marketplace/${p.image}`} alt="" />
            : <i className={isService ? 'fas fa-concierge-bell' : 'fas fa-cube'} />}
        </div>
        <div className="MpCheckout-summary-item-body">
          <div className="MpCheckout-summary-item-name">{p?.name}</div>
          <div className="MpCheckout-summary-item-meta">
            <span className={'MpChip ' + cycleCls}>
              <i className={cycleIcon} /> {cycleLabel}
            </span>
            {isService && (
              <span className="MpChip MpChip--ot">
                <i className="fas fa-concierge-bell" /> {this.t('checkout.service_chip') || 'Serviço'}
              </span>
            )}
            {it.quantity > 1 && <small>× {it.quantity}</small>}
          </div>
        </div>
        <div className="MpCheckout-summary-item-price">
          {formatMoney((p?.price ?? 0) * it.quantity)}
        </div>
      </li>
    );
  }

  field(name: keyof CheckoutPage['billing'], required = false, type = 'text') {
    return (
      <div className="MpCheckout-field">
        <label>
          {this.t('checkout.field.' + name)}
          {required && <span className="MpCheckout-req">*</span>}
        </label>
        <input
          className="MpCheckout-input"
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
