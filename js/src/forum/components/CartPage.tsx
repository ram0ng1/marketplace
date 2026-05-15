import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { cartStore, CartState } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';

declare const m: any;

export default class CartPage extends Page {
  unsub?: () => void;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpCart-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.cart.title')));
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

  /**
   * Wrap genérico para handlers de quantidade/remoção. cartStore.update/remove
   * podem rejeitar (rede, 409, conflito de estado). Sem catch aqui o erro
   * vira `unhandledrejection` e a UI fica dessincronizada com o servidor.
   */
  async handleCartOp(op: () => Promise<any>) {
    try {
      await op();
    } catch (e: any) {
      const code = e?.response?.error || 'cart_op_error';
      app.alerts.show({ type: 'error' }, this.t('cart.update_error_' + code, { fallback: this.t('cart.clear_error') }));
      // cartStore já restaurou o estado em caso de falha — só precisa redraw
      m.redraw();
    }
  }

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  view() {
    const state: CartState = cartStore.get();
    const itemCount = state.items.reduce((s, it) => s + it.quantity, 0);

    return (
      <div className="MpCart">
        {MpNavHelper()}
        <header className="MpCart-header">
          <div className="MpCart-headerTitle">
            <h1>{this.t('cart.title')}</h1>
            <span className="MpCart-count">
              {state.items.length === 0
                ? this.t('cart.empty_hint')
                : this.t('cart.items_count', { count: itemCount })}
            </span>
          </div>
        </header>

        <section className="MpCart-section">
          {state.items.length > 0 && (
            <div className="MpCart-toolbar">
              <a
                href={app.route('marketplace.shop')}
                config={m.route.link}
                className="MpCart-continueLink"
              >
                <i className="fas fa-arrow-left" /> {this.t('cart.continue') || 'Continuar comprando'}
              </a>
              <button
                type="button"
                className="MpBtn MpBtn--ghost MpCart-clearBtn"
                onclick={() => this.confirmClear()}
              >
                <i className="fas fa-trash-alt" /> {this.t('cart.clear')}
              </button>
            </div>
          )}

          {state.loading ? (
            <LoadingIndicator />
          ) : state.items.length === 0 ? (
            <div className="MpCart-empty">
              <i className="fas fa-shopping-cart" />
              <p>{this.t('cart.empty')}</p>
              <a
                href={app.route('marketplace.shop')}
                config={m.route.link}
                className="MpBtn MpBtn--primary"
              >
                <i className="fas fa-store" /> {this.t('cart.go_shop')}
              </a>
            </div>
          ) : (
            <div className="MpCart-grid">
              <main className="MpCart-main">
                <div className="MpCart-items">
                  {state.items.map((it) => this.renderItem(it))}
                </div>
              </main>

              <aside className="MpCart-side">
                <div className="MpCart-summary">
                  <h3>{this.t('checkout.summary')}</h3>

                  <div className="MpCart-summary-row">
                    <span>{this.t('cart.subtotal')}</span>
                    <strong>{formatMoney(state.totals.subtotal)}</strong>
                  </div>
                  {state.totals.shipping > 0 && (
                    <div className="MpCart-summary-row">
                      <span>{this.t('cart.shipping')}</span>
                      <strong>{formatMoney(state.totals.shipping)}</strong>
                    </div>
                  )}
                  <div className="MpCart-summary-row MpCart-summary-row--total">
                    <span>{this.t('cart.total')}</span>
                    <strong>{formatMoney(state.totals.total)}</strong>
                  </div>

                  <a
                    href={app.route('marketplace.checkout')}
                    config={m.route.link}
                    className="MpBtn MpBtn--primary MpCart-checkoutBtn"
                  >
                    <i className="fas fa-lock" /> {this.t('cart.checkout')}
                  </a>
                </div>
              </aside>
            </div>
          )}
        </section>
      </div>
    );
  }

  renderItem(it: any) {
    // Bundle item: linha única representando o pacote inteiro.
    if (it.bundle) {
      const b = it.bundle;
      const color = this.colorFor(b.name || 'x');
      return (
        <div className="MpCart-item MpCart-item--bundle" key={it.id}>
          <div
            className="MpCart-item-icon"
            style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}
          >
            {b.image
              ? <img src={`/assets/marketplace/${b.image}`} alt="" />
              : <i className="fas fa-boxes" />}
          </div>
          <div className="MpCart-item-body">
            <div className="MpCart-item-name">
              <i className="fas fa-boxes" /> {b.name}
            </div>
            <div className="MpCart-item-chips">
              <span className="MpChip MpChip--ot">
                <i className="fas fa-boxes" /> {this.t('cart.bundle') || 'Pacote'}
              </span>
              {(b.products as any[]).slice(0, 3).map((p) => (
                <span key={p.id} className="MpChip">
                  <i className={p.package_name ? 'fab fa-php' : 'fas fa-cube'} /> {p.name}
                </span>
              ))}
              {b.products.length > 3 && (
                <span className="MpChip">+{b.products.length - 3}</span>
              )}
            </div>
          </div>
          <div className="MpCart-item-qty">
            <span style="padding: 0 14px; font-weight: 800;">×{it.quantity}</span>
          </div>
          <div className="MpCart-item-total">
            <strong>{formatMoney(b.price * it.quantity)}</strong>
          </div>
          <button
            type="button"
            className="MpCart-item-remove"
            title={this.t('cart.remove') as string}
            onclick={() => this.handleCartOp(() => cartStore.remove(it.id))}
          >
            <i className="fas fa-trash" />
          </button>
        </div>
      );
    }

    const p = it.product;
    if (!p) return null;
    // Cap por tipo: físico = stock, pool = assets disponíveis, demais = 999
    const max = p.type === 'physical'
      ? (p.stock ?? 1)
      : ((p as any).unique_per_buyer
          ? Math.max(1, Number((p as any).pool_available ?? 0))
          : 999);
    const color = this.colorFor(p.name || 'x');
    const isService  = p.type === 'service';
    const isComposer = !!p.package_name;
    const isRecurring = p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly';
    // Em produtos com dual-billing o cliente escolhe o ciclo no momento do
    // add-to-cart, salvo em CartItem.selected_cycle. Aqui usamos esse valor
    // como "ciclo efetivo" — sem ele, cai no billing_cycle padrão do produto.
    const effectiveCycle: string = it.selected_cycle || p.billing_cycle;

    return (
      <div className="MpCart-item" key={it.id}>
        <a
          href={productUrl(p)}
          config={m.route.link}
          className="MpCart-item-icon"
          style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}
        >
          {p.image
            ? <img src={`/assets/marketplace/${p.image}`} alt="" />
            : <i className={
              isService  ? 'fas fa-concierge-bell'
              : isComposer ? 'fab fa-php'
              : p.type === 'digital' ? 'fas fa-cloud-download-alt'
              : 'fas fa-box'
            } />}
        </a>

        <div className="MpCart-item-body">
          <a href={productUrl(p)} config={m.route.link} className="MpCart-item-name">
            {p.name}
          </a>
          <div className="MpCart-item-chips">
            {isComposer && (
              <span className="MpChip MpChip--ot">
                <i className="fab fa-php" /> Composer
              </span>
            )}
            {isService && (
              <span className="MpChip MpChip--ot">
                <i className="fas fa-concierge-bell" /> {this.t('shop.service') || 'Serviço'}
              </span>
            )}
            {effectiveCycle === 'monthly' && (
              <span className="MpChip MpChip--sub">
                <i className="fas fa-sync-alt" /> {this.t('checkout.cycle_monthly') || 'Mensal'}
              </span>
            )}
            {effectiveCycle === 'yearly' && (
              <span className="MpChip MpChip--sub">
                <i className="fas fa-sync-alt" /> {this.t('checkout.cycle_yearly') || 'Anual'}
              </span>
            )}
            {p.is_open_source && (
              <span className="MpChip">
                <i className="fas fa-code" /> {this.t('shop.open_source') || 'Open source'}
              </span>
            )}
          </div>
          {!p.is_open_source && (
            <div className="MpCart-item-unitPrice">
              {formatMoney(p.price)} {this.t('cart.each') || 'cada'}
            </div>
          )}
        </div>

        <div className="MpCart-item-qty">
          <button
            type="button"
            disabled={it.quantity <= 1}
            onclick={() => this.handleCartOp(() => cartStore.update(it.id, Math.max(1, it.quantity - 1)))}
          >
            <i className="fas fa-minus" />
          </button>
          <input
            type="number"
            min="1"
            max={max}
            value={it.quantity}
            onchange={(e: Event) => {
              const q = Math.max(1, Math.min(max, Number((e.target as HTMLInputElement).value) || 1));
              this.handleCartOp(() => cartStore.update(it.id, q));
            }}
          />
          <button
            type="button"
            disabled={it.quantity >= max}
            onclick={() => this.handleCartOp(() => cartStore.update(it.id, Math.min(max, it.quantity + 1)))}
          >
            <i className="fas fa-plus" />
          </button>
        </div>

        <div className="MpCart-item-total">
          {p.is_open_source ? (
            <span className="MpCart-item-total-free">{this.t('shop.free') || 'Grátis'}</span>
          ) : (
            <>
              <strong>{formatMoney(p.price * it.quantity)}</strong>
              {isRecurring && (
                <small>/{effectiveCycle === 'yearly' ? this.t('shop.per_year_short') : this.t('shop.per_month_short')}</small>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          className="MpCart-item-remove"
          title={this.t('cart.remove') as string}
          onclick={() => this.handleCartOp(() => cartStore.remove(it.id))}
        >
          <i className="fas fa-trash" />
        </button>
      </div>
    );
  }
}
