import app from 'flarum/forum/app';
import { confirmAsync } from '../../common/components/confirmAsync';
import Dropdown from 'flarum/common/components/Dropdown';
import Icon from 'flarum/common/components/Icon';
import classList from 'flarum/common/utils/classList';
import extractText from 'flarum/common/utils/extractText';
import type Mithril from 'mithril';
import { cartStore, CartState } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';
import { mpImage } from '../../common/utils/mpImage';

export default class CartDropdown extends Dropdown {
  unsub?: () => void;

  static initAttrs(attrs: any) {
    attrs.className = classList('CartDropdown HeaderDropdown', attrs.className);
    attrs.buttonClassName ||= 'Button Button--flat';
    attrs.menuClassName ||= 'Dropdown-menu--right MarketplaceCartDropdown-menu';
    attrs.icon ||= 'fas fa-shopping-cart';
    attrs.label ||= extractText(app.translator.trans('ramon-marketplace.forum.cart.tooltip'));
    attrs.accessibleToggleLabel ||= extractText(app.translator.trans('ramon-marketplace.forum.cart.tooltip'));
    super.initAttrs(attrs);
  }

  oninit(vnode: Mithril.Vnode) {
    super.oninit(vnode);
    this.unsub = cartStore.subscribe(() => m.redraw());
  }

  onremove(vnode: Mithril.Vnode) {
    super.onremove(vnode);
    this.unsub?.();
  }

  getButton(children: Mithril.ChildArray): Mithril.Vnode<any, any> {
    const vdom = super.getButton(children);
    vdom.attrs.title = this.attrs.label;
    vdom.attrs.onclick = this.onclick.bind(this);
    const unread = cartStore.getUnread();
    vdom.attrs.className = classList(vdom.attrs.className, unread > 0 && 'new');
    return vdom;
  }

  getButtonContent(): Mithril.ChildArray {
    const count = cartStore.get().totals.count || 0;
    // Sem `key` de propósito: o Dropdown.getButton() do core mescla este conteúdo
    // com nós próprios (caret etc.) SEM key no mesmo fragment. Adicionar key
    // aqui mistura keyed/unkeyed e faz o Mithril lançar "vnodes must either all
    // have keys or none have keys". Por isso a regra jsx-key é desligada neste
    // bloco — são irmãos estáticos, não uma lista dinâmica.
    /* eslint-disable react/jsx-key */
    return [
      <Icon name={this.attrs.icon as string} className="Button-icon" />,
      count > 0 && (
        <span className="Bubble HeaderDropdownBubble" data-digits={String(count).length}>
          {count}
        </span>
      ),
      <span className="Button-label">
        <span className="Button-labelText">{this.attrs.label}</span>
      </span>,
    ];
    /* eslint-enable react/jsx-key */
  }

  getMenu() {
    return <div className={classList('Dropdown-menu', this.attrs.menuClassName)}>{this.showing && this.getContent()}</div>;
  }

  onclick() {
    if (app.drawer?.isOpen?.()) {
      m.route.set(app.route('marketplace.cart'));
    } else {
      cartStore.markSeen();
      // Refresh do dropdown — falha aqui só mantém estado anterior, sem
      // travar UI. Loga mesmo assim (era erro fantasma antes).
      cartStore.load().catch((e: any) => console.warn('[marketplace cart dropdown refresh]', e));
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  async confirmClear() {
    const ok = await confirmAsync({
      title: (this.t('cart.confirm_clear_title') as unknown as string) || 'Esvaziar carrinho',
      message: this.t('cart.confirm_clear') as unknown as string,
      confirmLabel: (this.t('cart.confirm_clear_action') as unknown as string) || 'Esvaziar',
      danger: true,
    });
    if (!ok) return;
    try {
      await cartStore.clear();
      app.alerts.show({ type: 'success' }, this.t('cart.cleared'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('cart.clear_error'));
    }
  }

  getContent() {
    const state: CartState = cartStore.get();
    const { items, totals } = state;

    return (
      <div className="MarketplaceCartDropdown">
        <header className="MarketplaceCartDropdown-head">
          <strong>{this.t('cart.title')}</strong>
          <div className="MarketplaceCartDropdown-headMeta">
            <span>
              {totals.count} {totals.count === 1 ? this.t('cart.item_one') : this.t('cart.item_many')}
            </span>
            {items.length > 0 && (
              <button
                type="button"
                className="MarketplaceCartDropdown-clear"
                title={this.t('cart.clear') as unknown as string}
                onclick={(e: Event) => {
                  e.stopPropagation();
                  e.preventDefault();
                  this.confirmClear();
                }}
              >
                <i className="fas fa-trash-alt" />
              </button>
            )}
          </div>
        </header>

        {items.length === 0 ? (
          <div className="MarketplaceCartDropdown-empty">
            <i className="fas fa-shopping-cart" />
            <p>{this.t('cart.empty')}</p>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary MpBtn--block">
              {this.t('cart.go_shop')}
            </a>
          </div>
        ) : (
          <>
            <ul className="MarketplaceCartDropdown-items">
              {items.map((it) => (
                <li key={it.id}>
                  <div className="thumb">
                    {it.product?.image ? (
                      <img {...mpImage(it.product.image)} alt="" loading="lazy" />
                    ) : (
                      <i className={`fas ${it.product?.type === 'digital' ? 'fa-cloud-download-alt' : 'fa-box'}`} />
                    )}
                  </div>
                  <div className="info">
                    <a className="name" href={it.product ? productUrl(it.product) : ''} config={it.product ? m.route.link : null}>
                      {it.product?.name ?? ''}
                    </a>
                    <span className="qty">
                      {it.product?.is_open_source ? (
                        <>× {it.quantity}</>
                      ) : (
                        <>
                          {it.quantity} × {formatMoney(it.product?.price ?? 0)}
                        </>
                      )}
                    </span>
                  </div>
                  <strong className="price">
                    {it.product?.is_open_source ? (
                      <span style={{ color: 'var(--mp-success)' }}>{this.t('shop.free')}</span>
                    ) : (
                      <>
                        {formatMoney((it.product?.price ?? 0) * it.quantity)}
                        {(it.product?.billing_cycle === 'monthly' || it.product?.billing_cycle === 'yearly') && (
                          <small style={{ display: 'block', fontSize: 10, color: 'var(--mp-muted)', fontWeight: 500 }}>
                            /
                            {(it.selected_cycle || it.product.billing_cycle) === 'yearly'
                              ? this.t('shop.per_year_short')
                              : this.t('shop.per_month_short')}
                          </small>
                        )}
                      </>
                    )}
                  </strong>
                  <button
                    type="button"
                    className="remove"
                    title={this.t('cart.remove') as unknown as string}
                    onclick={(e: Event) => {
                      e.stopPropagation();
                      e.preventDefault();
                      cartStore.remove(it.id);
                    }}
                  >
                    <i className="fas fa-times" />
                  </button>
                </li>
              ))}
            </ul>

            <footer className="MarketplaceCartDropdown-footer">
              <div className="totals">
                <span>{this.t('cart.subtotal')}</span>
                <strong>{formatMoney(totals.subtotal)}</strong>
              </div>
              <div className="actions">
                <a href={app.route('marketplace.cart')} config={m.route.link} className="MpBtn MpBtn--outline MpBtn--small MpBtn--block">
                  {this.t('cart.view')}
                </a>
                <a href={app.route('marketplace.checkout')} config={m.route.link} className="MpBtn MpBtn--primary MpBtn--small MpBtn--block">
                  <i className="fas fa-lock" /> {this.t('cart.checkout')}
                </a>
              </div>
            </footer>
          </>
        )}
      </div>
    );
  }
}
