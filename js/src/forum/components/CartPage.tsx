import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { cartStore, CartState } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';

export default class CartPage extends Page {
  unsub?: () => void;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplaceCartPage';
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

  async confirmClear() {
    const msg = this.t('cart.confirm_clear') as string;
    if (!window.confirm(msg)) return;
    try {
      await cartStore.clear();
      app.alerts.show({ type: 'success' }, this.t('cart.cleared'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('cart.clear_error'));
    }
  }

  view() {
    const state: CartState = cartStore.get();
    const itemCount = state.items.reduce((s, it) => s + it.quantity, 0);

    return (
      <div className="container MarketplaceCart">
        <header className="MarketplaceCart-header">
          <div>
            <h1>{this.t('cart.title')}</h1>
            <p>
              {state.items.length === 0
                ? this.t('cart.empty_hint')
                : this.t('cart.items_count', { count: itemCount })}
            </p>
          </div>
          {state.items.length > 0 && (
            <button
              type="button"
              className="Button Button--text MarketplaceCart-clear"
              onclick={() => this.confirmClear()}
            >
              <i className="fas fa-trash-alt" /> {this.t('cart.clear')}
            </button>
          )}
        </header>

        {state.loading ? (
          <LoadingIndicator />
        ) : state.items.length === 0 ? (
          <div className="MarketplaceCart-empty">
            <i className="fas fa-shopping-cart" />
            <p>{this.t('cart.empty')}</p>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="Button Button--primary">
              <i className="fas fa-store" /> {this.t('cart.go_shop')}
            </a>
          </div>
        ) : (
          <div className="MarketplaceCart-body">
            <ul className="MarketplaceCart-items">
              {state.items.map((it) => {
                const p = it.product;
                const max = p?.type === 'physical' ? (p?.stock ?? 1) : 999;
                return (
                  <li className="MarketplaceCart-item" key={it.id}>
                    <div className="MarketplaceCart-itemImage">
                      {p?.image ? (
                        <img src={`/assets/marketplace/${p.image}`} alt={p.name ?? ''} />
                      ) : (
                        <i className={`fas ${p?.type === 'digital' ? 'fa-cloud-download-alt' : 'fa-box'}`} />
                      )}
                    </div>
                    <div className="MarketplaceCart-itemInfo">
                      <a
                        className="name"
                        href={p ? app.route('marketplace.product', { id: p.id }) : ''}
                        config={p ? m.route.link : null}
                      >
                        {p?.name ?? ''}
                      </a>
                      <span className="type">
                        {p?.type === 'digital' ? this.t('shop.digital') : this.t('shop.physical')}
                        {(p?.billing_cycle === 'monthly' || p?.billing_cycle === 'yearly') && (
                          <> · {this.t('shop.billing_' + p.billing_cycle)}</>
                        )}
                      </span>
                      {!p?.is_open_source && (
                        <div className="price">{formatMoney(p?.price ?? 0)} cada</div>
                      )}
                    </div>
                    <div className="MarketplaceCart-qty">
                      <button
                        type="button"
                        disabled={it.quantity <= 1}
                        onclick={async () => {
                          await cartStore.update(it.id, Math.max(1, it.quantity - 1));
                        }}
                      >
                        <i className="fas fa-minus" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        max={max}
                        value={it.quantity}
                        onchange={async (e: Event) => {
                          const q = Math.max(1, Math.min(max, Number((e.target as HTMLInputElement).value) || 1));
                          await cartStore.update(it.id, q);
                        }}
                      />
                      <button
                        type="button"
                        disabled={it.quantity >= max}
                        onclick={async () => {
                          await cartStore.update(it.id, Math.min(max, it.quantity + 1));
                        }}
                      >
                        <i className="fas fa-plus" />
                      </button>
                    </div>
                    <div className="MarketplaceCart-subtotal">
                      {p?.is_open_source ? (
                        <span style={{ color: 'var(--mp-success)' }}>{this.t('shop.free')}</span>
                      ) : (
                        <>
                          {formatMoney((p?.price ?? 0) * it.quantity)}
                          {(p?.billing_cycle === 'monthly' || p?.billing_cycle === 'yearly') && (
                            <small style={{ display: 'block', color: 'var(--mp-muted)', fontSize: 11 }}>
                              /{p.billing_cycle === 'yearly' ? this.t('shop.per_year_short') : this.t('shop.per_month_short')}
                            </small>
                          )}
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      className="MarketplaceCart-remove"
                      title={this.t('cart.remove') as string}
                      onclick={() => cartStore.remove(it.id)}
                    >
                      <i className="fas fa-trash" />
                    </button>
                  </li>
                );
              })}
            </ul>

            <aside className="MarketplaceCart-summary">
              <h3>{this.t('checkout.summary')}</h3>
              <div className="row">
                <span>{this.t('cart.subtotal')}</span>
                <strong>{formatMoney(state.totals.subtotal)}</strong>
              </div>
              <div className="row">
                <span>{this.t('cart.shipping')}</span>
                <strong>
                  {state.totals.shipping === 0
                    ? <span style={{ color: 'var(--mp-success)' }}>{this.t('cart.free') || 'Grátis'}</span>
                    : formatMoney(state.totals.shipping)}
                </strong>
              </div>
              <div className="row MarketplaceCart-total">
                <span>{this.t('cart.total')}</span>
                <strong>{formatMoney(state.totals.total)}</strong>
              </div>
              <a
                href={app.route('marketplace.checkout')}
                config={m.route.link}
                className="Button Button--primary Button--block MarketplaceCart-checkoutBtn"
              >
                <i className="fas fa-lock" /> {this.t('cart.checkout')}
              </a>
            </aside>
          </div>
        )}
      </div>
    );
  }
}
