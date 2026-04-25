import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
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
  // Cupom
  couponInput = '';
  couponApplied: { code: string; discount_amount: number } | null = null;
  couponError = '';
  couponLoading = false;

  async applyCoupon() {
    const code = this.couponInput.trim();
    if (!code || this.couponLoading) return;
    this.couponLoading = true;
    this.couponError = '';
    m.redraw();
    try {
      const r = await api('POST', '/marketplace/coupons/validate', { code });
      this.couponApplied = {
        code: r.data.code,
        discount_amount: Number(r.data.discount_amount) || 0,
      };
      this.couponError = '';
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      this.couponApplied = null;
      this.couponError = this.t('coupon.' + err) as any || this.t('coupon.error') as any || 'Cupom inválido';
    } finally {
      this.couponLoading = false;
      m.redraw();
    }
  }

  removeCoupon() {
    this.couponApplied = null;
    this.couponInput = '';
    this.couponError = '';
  }

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpCheckout-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.checkout.title')));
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
    // Encontra o item recorrente (há no máximo um por checkout; o backend
    // garante single-subscription-per-checkout).
    const subItem = state.items.find((i) => i.product?.billing_cycle && i.product.billing_cycle !== 'one_time');
    // Quando o produto suporta dual-billing, o cliente já decidiu mensal/anual
    // no add-to-cart — esse valor mora em selected_cycle. Caímos no
    // billing_cycle padrão pra produtos sem dual.
    const subCycle = (subItem as any)?.selected_cycle || subItem?.product?.billing_cycle;
    // O preço cobrado a cada ciclo INCLUI a taxa de processamento (quando
    // o passthrough está ligado). Backend manda essa taxa por ciclo em
    // totals.stripe_fee — somamos pra refletir o que o Stripe vai cobrar
    // de fato em cada renovação.
    const stripeFee = Number(state.totals?.stripe_fee ?? 0);
    const subPrice = subItem
      ? formatMoney(((subItem.product?.price ?? 0) * subItem.quantity) + stripeFee)
      : '';

    return (
      <div className="MpCheckout">
        {MpNavHelper()}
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

                {/* Input de cupom */}
                <div className="MpCheckout-coupon">
                  {this.couponApplied ? (
                    <div className="MpCheckout-coupon-applied">
                      <div>
                        <i className="fas fa-check-circle" />{' '}
                        <strong>{this.couponApplied.code}</strong>
                        <small>− {formatMoney(this.couponApplied.discount_amount)}</small>
                      </div>
                      <button
                        type="button"
                        className="MpCheckout-coupon-remove"
                        onclick={() => this.removeCoupon()}
                        title={this.t('coupon.remove') as string}
                      >
                        <i className="fas fa-times" />
                      </button>
                    </div>
                  ) : (
                    <div className="MpCheckout-coupon-form">
                      <input
                        type="text"
                        className="MpCheckout-input"
                        placeholder={this.t('coupon.placeholder') as string || 'Código do cupom'}
                        value={this.couponInput}
                        oninput={(e: InputEvent) => { this.couponInput = (e.target as HTMLInputElement).value.toUpperCase(); }}
                        onkeydown={(e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); this.applyCoupon(); } }}
                      />
                      <button
                        type="button"
                        className="MpBtn MpBtn--outline MpBtn--small"
                        disabled={!this.couponInput.trim() || this.couponLoading}
                        onclick={() => this.applyCoupon()}
                      >
                        {this.couponLoading
                          ? <i className="fas fa-circle-notch fa-spin" />
                          : (this.t('coupon.apply') || 'Aplicar')}
                      </button>
                    </div>
                  )}
                  {this.couponError && (
                    <div className="MpCheckout-coupon-error">
                      <i className="fas fa-exclamation-circle" /> {this.couponError}
                    </div>
                  )}
                </div>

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
                  {this.couponApplied && (
                    <div className="MpCheckout-summary-row MpCheckout-summary-row--discount">
                      <span>{this.t('coupon.discount_label', { code: this.couponApplied.code }) || `Desconto (${this.couponApplied.code})`}</span>
                      <strong>− {formatMoney(this.couponApplied.discount_amount)}</strong>
                    </div>
                  )}
                  {(state.totals as any).stripe_fee > 0 && (
                    <div className="MpCheckout-summary-row">
                      <span title={this.t('checkout.fee_hint') as string || 'Taxa de processamento'}>
                        {this.t('checkout.processing_fee') || 'Taxa de processamento'}
                        <i className="fas fa-info-circle MpCheckout-feeInfo" />
                      </span>
                      <strong>{formatMoney((state.totals as any).stripe_fee)}</strong>
                    </div>
                  )}
                  <div className="MpCheckout-summary-row MpCheckout-summary-row--total">
                    <span>{this.t('cart.total')}</span>
                    <strong>{formatMoney(Math.max(0, state.totals.total - (this.couponApplied?.discount_amount ?? 0)))}</strong>
                  </div>
                </div>

                {subCycle && (
                  <div className="MpCheckout-subNotice">
                    <i className="fas fa-sync-alt" />
                    <div>
                      <strong>{this.t('checkout.subscription_notice')}</strong>
                      <small>
                        {subCycle === 'yearly'
                          ? this.t('checkout.subscription_yearly_hint', { price: subPrice })
                          : this.t('checkout.subscription_monthly_hint', { price: subPrice })}
                      </small>
                    </div>
                  </div>
                )}

                <Button
                  type="submit"
                  className="MpBtn MpBtn--primary MpCheckout-payBtn"
                  loading={this.submitting}
                >
                  {/*
                    Pedido grátis (todos itens open-source ou cupom 100%):
                    botão diz "Finalizar" — não há cartão envolvido.
                    Caso contrário: "Assinar com cartão" (assinatura) ou
                    "Pagar com cartão" (one-time).
                  */}
                  {(() => {
                    const allFree = state.items.length > 0
                      && state.items.every((i: any) => i.product?.is_open_source || (i.product?.price ?? 0) === 0);
                    const finalTotal = Math.max(0, state.totals.total - (this.couponApplied?.discount_amount ?? 0));
                    const isFree = allFree || finalTotal <= 0;
                    if (isFree) {
                      return <><i className="fas fa-check" />{' '}{this.t('checkout.finish') || 'Finalizar'}</>;
                    }
                    return <><i className="fas fa-lock" />{' '}{subCycle ? this.t('checkout.subscribe') : this.t('checkout.pay')}</>;
                  })()}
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
    // Ciclo efetivo: se o cliente escolheu mensal/anual em produto dual,
    // selected_cycle vence o billing_cycle default do produto.
    const cycle = it.selected_cycle || p?.billing_cycle || 'one_time';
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
        coupon_code: this.couponApplied?.code,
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
      // Defesa anti-duplicação: backend rejeitou itens que o cliente já
      // possui. Mostra os nomes específicos pra ele saber o que tirar
      // do carrinho. O cart agora bloqueia já no add(), então isso só
      // dispara em estados raros (carrinho velho de antes da compra).
      if (err === 'already_owned' && Array.isArray(e?.response?.duplicates)) {
        app.alerts.show(
          { type: 'warning' },
          (this.t('checkout.error.already_owned_list', { items: e.response.duplicates.join(', ') })
            || ('Você já possui: ' + e.response.duplicates.join(', '))) as any
        );
      } else {
        app.alerts.show(
          { type: 'error' },
          this.t('checkout.error.' + err, {
            fallback: this.t('checkout.error.generic'),
          })
        );
      }
    } finally {
      this.submitting = false;
      m.redraw();
    }
  }
}
