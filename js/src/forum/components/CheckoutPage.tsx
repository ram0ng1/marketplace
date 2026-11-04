import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import Button from 'flarum/common/components/Button';
import MpSkeleton from './MpSkeleton';
import { api } from '../../common/utils/api';
import { cartStore, CartState } from '../../common/utils/cartStore';
import { formatMoney } from '../../common/utils/currency';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';
import { mpImage } from '../../common/utils/mpImage';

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
  ageConfirmed = false;
  // Cupom
  couponInput = '';
  couponApplied: { code: string; discount_amount: number } | null = null;
  couponError = '';
  couponLoading = false;
  // Gift card
  giftInput = '';
  giftApplied: { code: string; applicable: number } | null = null;
  giftError = '';
  giftLoading = false;
  // Totais cotados pelo backend com cupom/gift aplicados. A taxa de
  // processamento incide sobre o líquido (subtotal - abatimentos), então o
  // valor exibido aqui é o que o Stripe vai cobrar de fato. Sem cupom/gift,
  // caímos em state.totals.
  quote: (CartState['totals'] & { stripe_fee?: number }) | null = null;
  // Order bump: add-ons de 1 clique sugeridos no checkout (curados no admin).
  bumps: any[] = [];
  bumpsLoaded = false;
  addingBump: number | null = null;
  // Activation fields preenchidos pelo cliente no checkout
  actFieldsByProduct: any[] = []; // [{ product_id, product_name, fields: [...] }]
  actFieldsLoaded = false;
  actFieldsLoadedKey = '';
  actValueMap: Record<number, string> = {}; // field_id → value
  actManualOpen: { url: string; label: string } | null = null;

  async applyCoupon() {
    const code = this.couponInput.trim();
    if (!code || this.couponLoading) return;
    this.couponLoading = true;
    this.couponError = '';
    m.redraw();
    try {
      const r = await api('POST', '/marketplace/coupons/validate', { code, gift_card_code: this.giftApplied?.code });
      this.applyQuote(r.data);
      this.couponApplied = {
        code: r.data.code,
        discount_amount: Number(r.data.discount_amount) || 0,
      };
      this.couponError = '';
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      this.couponApplied = null;
      this.couponError = (this.t('coupon.' + err) as any) || (this.t('coupon.error') as any) || 'Cupom inválido';
    } finally {
      this.couponLoading = false;
      m.redraw();
    }
  }

  removeCoupon() {
    this.couponApplied = null;
    this.couponInput = '';
    this.couponError = '';
    void this.requote();
  }

  // Gift card ligado no admin? Mesmo flag que gateia a nav, a rota /gift-cards
  // e a API (FeatureGateMiddleware). `!== false` porque o default é ligado.
  giftEnabled(): boolean {
    return app.forum.attribute('marketplace_giftcards_enabled') !== false;
  }

  async applyGift() {
    const code = this.giftInput.trim();
    if (!code || this.giftLoading) return;
    this.giftLoading = true;
    this.giftError = '';
    m.redraw();
    try {
      const r = await api('POST', '/marketplace/gift-cards/check', { code, coupon_code: this.couponApplied?.code });
      this.applyQuote(r.data);
      this.giftApplied = {
        code: r.data.code,
        applicable: Number(r.data.applicable) || 0,
      };
      this.giftError = '';
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      this.giftApplied = null;
      this.giftError = (this.t('gift.' + err) as any) || (this.t('gift.error') as any) || 'Gift card inválido';
    } finally {
      this.giftLoading = false;
      m.redraw();
    }
  }

  removeGift() {
    this.giftApplied = null;
    this.giftInput = '';
    this.giftError = '';
    void this.requote();
  }

  /** Absorve a cotação devolvida por validate/check (totais + abatimentos recalculados). */
  applyQuote(data: any) {
    this.quote = data?.totals ?? null;
    if (this.giftApplied && typeof data?.gift_applied === 'number') this.giftApplied.applicable = data.gift_applied;
    if (this.couponApplied && typeof data?.discount_amount === 'number') this.couponApplied.discount_amount = data.discount_amount;
  }

  /** Recota quando o carrinho muda (bump) ou um dos abatimentos sai. */
  async requote() {
    try {
      if (this.couponApplied) {
        const r = await api('POST', '/marketplace/coupons/validate', {
          code: this.couponApplied.code,
          gift_card_code: this.giftApplied?.code,
        });
        this.applyQuote(r.data);
      } else if (this.giftApplied) {
        const r = await api('POST', '/marketplace/gift-cards/check', { code: this.giftApplied.code });
        this.applyQuote(r.data);
      } else {
        this.quote = null;
      }
    } catch {
      // Cotação falhou (ex.: cupom expirou no meio): cai no total local. O
      // checkout revalida tudo server-side antes de cobrar.
      this.quote = null;
    } finally {
      m.redraw();
    }
  }

  /** Total a pagar: cotação do backend quando há cupom/gift, senão o total do carrinho. */
  finalTotal(state: CartState): number {
    if (this.quote) return Math.max(0, Number(this.quote.total) || 0);
    return Math.max(0, state.totals.total - (this.couponApplied?.discount_amount ?? 0) - (this.giftApplied?.applicable ?? 0));
  }

  loadBumps() {
    const state = cartStore.get();
    const exclude = state.items
      .map((i: any) => i.product_id)
      .filter(Boolean)
      .join(',');
    api('GET', `/marketplace/order-bumps${exclude ? `?exclude=${exclude}` : ''}`)
      .then((r: any) => {
        this.bumps = Array.isArray(r?.data) ? r.data : [];
      })
      .catch(() => {
        this.bumps = [];
      })
      .finally(() => {
        this.bumpsLoaded = true;
        m.redraw();
      });
  }

  async addBump(id: number) {
    if (this.addingBump) return;
    this.addingBump = id;
    m.redraw();
    try {
      await cartStore.add(id, 1);
      // O item entra no carrinho; some da lista de bumps no próximo render
      // (filtramos pelos ids do carrinho em renderOrderBumps).
      if (this.couponApplied || this.giftApplied) await this.requote();
    } catch (e: any) {
      const code = e?.response?.error ?? '';
      if (code === 'already_owned') {
        this.bumps = this.bumps.filter((b) => b.id !== id);
      } else {
        app.alerts.show({ type: 'error' }, this.t('shop.add_error') || 'Erro ao adicionar');
      }
    } finally {
      this.addingBump = null;
      m.redraw();
    }
  }

  /** "Adicione à sua compra": add-ons de 1 clique, ocultando o que já está no carrinho. */
  renderOrderBumps(state: CartState) {
    if (!this.bumpsLoaded) return null;
    const cartIds = new Set(state.items.map((i: any) => i.product_id));
    const bumps = this.bumps.filter((b) => !cartIds.has(b.id)).slice(0, 3);
    if (bumps.length === 0) return null;

    return (
      <div className="MpCheckout-bumps">
        <div className="MpCheckout-bumps-head">
          <i className="fas fa-plus-circle" /> {this.t('bump.title') || 'Adicione à sua compra'}
        </div>
        {bumps.map((b) => {
          const price = b.on_sale && b.sale_price != null ? b.sale_price : b.price;
          const adding = this.addingBump === b.id;
          return (
            <div className="MpCheckout-bump" key={b.id}>
              <div className="MpCheckout-bump-info">
                <span className="MpCheckout-bump-name" title={b.name}>
                  {b.name}
                </span>
                <span className="MpCheckout-bump-price">{b.is_open_source ? this.t('shop.free') || 'Grátis' : formatMoney(price)}</span>
              </div>
              <button
                type="button"
                className="MpBtn MpBtn--outline MpBtn--small MpCheckout-bump-add"
                disabled={adding}
                onclick={() => this.addBump(b.id)}
              >
                <i className={adding ? 'fas fa-circle-notch fa-spin' : 'fas fa-plus'} /> {this.t('bump.add') || 'Adicionar'}
              </button>
            </div>
          );
        })}
      </div>
    );
  }

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpCheckout-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.checkout.title')));
    if (!loginGuard()) return;
    if (app.session.user) {
      this.billing.full_name = app.session.user.displayName();
      this.billing.email = app.session.user.email() || '';
    }
    this.unsub = cartStore.subscribe(() => {
      this.maybeLoadActivationFields();
      m.redraw();
    });
    cartStore
      .load()
      .then(() => {
        this.maybeLoadActivationFields();
        this.loadBumps();
      })
      .catch(() => {
        // Falha aqui = checkout fica sem campos de ativação. Avisa explicitamente
        // pra cliente saber que precisa recarregar (sem isso, ficaria preso
        // achando que tudo está OK quando na verdade backend não respondeu).
        app.alerts.show(
          { type: 'error', dismissible: true } as any,
          extractText(
            app.translator.trans('ramon-marketplace.forum.checkout.load_error', { fallback: 'Falha ao carregar carrinho. Recarregue a página.' })
          )
        );
      });
  }

  // Recarrega os fields de ativação se a composição do carrinho mudou
  // (chave = ids ordenados). Evita refetch redundante a cada redraw.
  async maybeLoadActivationFields() {
    const state = cartStore.get();
    const ids = state.items
      .filter((i) => i.product?.type === 'service')
      .map((i) => i.product_id)
      .sort((a, b) => a - b);
    const key = ids.join(',');
    if (key === this.actFieldsLoadedKey) return;
    this.actFieldsLoadedKey = key;
    if (!ids.length) {
      this.actFieldsByProduct = [];
      this.actFieldsLoaded = true;
      return;
    }
    try {
      const r = await api('GET', `/marketplace/checkout-activation-fields?product_ids=${ids.join(',')}`);
      this.actFieldsByProduct = r.data ?? [];
    } catch {
      this.actFieldsByProduct = [];
    } finally {
      this.actFieldsLoaded = true;
      m.redraw();
    }
  }

  onremove(vnode: any) {
    super.onremove(vnode);
    this.unsub?.();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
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
    const subPrice = subItem ? formatMoney((subItem.product?.price ?? 0) * subItem.quantity + stripeFee) : '';

    return (
      <div className="MpCheckout">
        {MpNavHelper()}
        <header className="MpCheckout-header">
          <div className="MpCheckout-headerTitle">
            <h1>{this.t('checkout.title')}</h1>
          </div>
          <a href={app.route('marketplace.cart')} config={m.route.link} className="MpBtn MpBtn--ghost">
            <i className="fas fa-chevron-left" /> {this.t('checkout.back_to_cart') || 'Voltar ao carrinho'}
          </a>
        </header>

        {state.loading ? (
          <MpSkeleton variant="checkout" />
        ) : state.items.length === 0 ? (
          <div className="MpCheckout-empty">
            <i className="fas fa-shopping-cart" />
            <p>{this.t('cart.empty')}</p>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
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

              {this.actFieldsByProduct.length > 0 && this.renderActivationSection(hasPhysical ? 3 : 2)}

              <section className="MpCheckout-section">
                <header>
                  <span className="MpCheckout-num">{this.notesSectionNum(hasPhysical)}</span>
                  <h2>{this.t('checkout.notes')}</h2>
                </header>
                <textarea
                  className="MpCheckout-textarea"
                  rows="3"
                  placeholder={this.t('checkout.notes_placeholder') as unknown as string}
                  value={this.notes}
                  oninput={(e: InputEvent) => (this.notes = (e.target as HTMLTextAreaElement).value)}
                />
              </section>
            </main>

            <aside className="MpCheckout-side">
              <div className="MpCheckout-summary">
                <h3>{this.t('checkout.summary')}</h3>

                <ul className="MpCheckout-summary-items">{state.items.map((it) => this.renderSummaryItem(it))}</ul>

                {this.renderOrderBumps(state)}

                {/* Input de cupom */}
                <div className="MpCheckout-coupon">
                  {this.couponApplied ? (
                    <div className="MpCheckout-coupon-applied">
                      <div>
                        <i className="fas fa-check-circle" /> <strong>{this.couponApplied.code}</strong>
                        <small>− {formatMoney(this.couponApplied.discount_amount)}</small>
                      </div>
                      <button
                        type="button"
                        className="MpCheckout-coupon-remove"
                        onclick={() => this.removeCoupon()}
                        title={this.t('coupon.remove') as unknown as string}
                      >
                        <i className="fas fa-times" />
                      </button>
                    </div>
                  ) : (
                    <div className="MpCheckout-coupon-form">
                      <input
                        type="text"
                        className="MpCheckout-input"
                        placeholder={(this.t('coupon.placeholder') as unknown as string) || 'Código do cupom'}
                        value={this.couponInput}
                        oninput={(e: InputEvent) => {
                          this.couponInput = (e.target as HTMLInputElement).value.toUpperCase();
                        }}
                        onkeydown={(e: KeyboardEvent) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            this.applyCoupon();
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="MpBtn MpBtn--outline MpBtn--small"
                        disabled={!this.couponInput.trim() || this.couponLoading}
                        onclick={() => this.applyCoupon()}
                      >
                        {this.couponLoading ? <i className="fas fa-circle-notch fa-spin" /> : this.t('coupon.apply') || 'Aplicar'}
                      </button>
                    </div>
                  )}
                  {this.couponError && (
                    <div className="MpCheckout-coupon-error">
                      <i className="fas fa-exclamation-circle" /> {this.couponError}
                    </div>
                  )}
                </div>

                {/* Input de gift card — some por completo quando o admin desliga
                    a feature (mesmo flag que gateia nav, rota e API). */}
                {this.giftEnabled() && (
                  <div className="MpCheckout-coupon MpCheckout-gift">
                    {this.giftApplied ? (
                      <div className="MpCheckout-coupon-applied">
                        <div>
                          <i className="fas fa-gift" /> <strong>{this.giftApplied.code}</strong>
                          <small>− {formatMoney(this.giftApplied.applicable)}</small>
                        </div>
                        <button
                          type="button"
                          className="MpCheckout-coupon-remove"
                          onclick={() => this.removeGift()}
                          title={this.t('gift.remove') as unknown as string}
                        >
                          <i className="fas fa-times" />
                        </button>
                      </div>
                    ) : (
                      <div className="MpCheckout-coupon-form">
                        <input
                          type="text"
                          className="MpCheckout-input"
                          placeholder={(this.t('gift.placeholder') as unknown as string) || 'Gift card'}
                          value={this.giftInput}
                          oninput={(e: InputEvent) => {
                            this.giftInput = (e.target as HTMLInputElement).value.toUpperCase();
                          }}
                          onkeydown={(e: KeyboardEvent) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              this.applyGift();
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="MpBtn MpBtn--outline MpBtn--small"
                          disabled={!this.giftInput.trim() || this.giftLoading}
                          onclick={() => this.applyGift()}
                        >
                          {this.giftLoading ? <i className="fas fa-circle-notch fa-spin" /> : this.t('gift.apply') || 'Aplicar'}
                        </button>
                      </div>
                    )}
                    {this.giftError && (
                      <div className="MpCheckout-coupon-error">
                        <i className="fas fa-exclamation-circle" /> {this.giftError}
                      </div>
                    )}
                  </div>
                )}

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
                  {this.giftApplied && (
                    <div className="MpCheckout-summary-row MpCheckout-summary-row--discount">
                      <span>
                        <i className="fas fa-gift" /> {this.giftApplied.code}
                      </span>
                      <strong>− {formatMoney(this.giftApplied.applicable)}</strong>
                    </div>
                  )}
                  {/* stripe_fee é opcional no Totals (presente só quando
                      stripe_fee_passthrough=1 no admin). Lê via cast tipado
                      em vez de `as any` pra documentar a shape. */}
                  {(() => {
                    const fee = (this.quote ?? (state.totals as { stripe_fee?: number })).stripe_fee ?? 0;
                    if (fee <= 0) return null;
                    return (
                      <div className="MpCheckout-summary-row">
                        <span title={(this.t('checkout.fee_hint') as unknown as string) || 'Taxa de processamento'}>
                          {this.t('checkout.processing_fee') || 'Taxa de processamento'}
                          <i className="fas fa-info-circle MpCheckout-feeInfo" />
                        </span>
                        <strong>{formatMoney(fee)}</strong>
                      </div>
                    );
                  })()}
                  <div className="MpCheckout-summary-row MpCheckout-summary-row--total">
                    <span>{this.t('cart.total')}</span>
                    <strong>{formatMoney(this.finalTotal(state))}</strong>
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

                <label className="MpCheckout-age">
                  <input
                    type="checkbox"
                    required
                    checked={this.ageConfirmed}
                    onchange={(e: Event) => (this.ageConfirmed = (e.target as HTMLInputElement).checked)}
                  />{' '}
                  {this.t('checkout.age_confirm')}
                </label>

                <Button
                  type="submit"
                  className="MpBtn MpBtn--primary MpCheckout-payBtn"
                  loading={this.submitting}
                  disabled={!this.ageConfirmed}
                >
                  {/*
                    Pedido grátis (todos itens open-source ou cupom 100%):
                    botão diz "Finalizar" — não há cartão envolvido.
                    Caso contrário: "Assinar com cartão" (assinatura) ou
                    "Pagar com cartão" (one-time).
                  */}
                  {(() => {
                    const allFree =
                      state.items.length > 0 && state.items.every((i: any) => i.product?.is_open_source || (i.product?.price ?? 0) === 0);
                    const finalTotal = this.finalTotal(state);
                    const isFree = allFree || finalTotal <= 0;
                    if (isFree) {
                      return (
                        <>
                          <i className="fas fa-check" /> {this.t('checkout.finish') || 'Finalizar'}
                        </>
                      );
                    }
                    return (
                      <>
                        <i className="fas fa-lock" /> {subCycle ? this.t('checkout.subscribe') : this.t('checkout.pay')}
                      </>
                    );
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
    const cycleLabel =
      cycle === 'monthly'
        ? this.t('checkout.cycle_monthly') || 'Mensal'
        : cycle === 'yearly'
          ? this.t('checkout.cycle_yearly') || 'Anual'
          : this.t('checkout.cycle_one_time') || 'Único';
    const cycleIcon = cycle === 'one_time' ? 'fas fa-shopping-bag' : 'fas fa-sync-alt';
    const cycleCls = cycle === 'one_time' ? '' : 'MpChip--sub';
    const isService = p?.type === 'service';

    return (
      <li key={it.id} className="MpCheckout-summary-item">
        <div className="MpCheckout-summary-item-img">
          {p?.image ? <img {...mpImage(p.image)} alt="" loading="lazy" /> : <i className={isService ? 'fas fa-concierge-bell' : 'fas fa-cube'} />}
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
        <div className="MpCheckout-summary-item-price">{formatMoney((p?.price ?? 0) * it.quantity)}</div>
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

  notesSectionNum(hasPhysical: boolean): number {
    let n = 2;
    if (hasPhysical) n++;
    if (this.actFieldsByProduct.length > 0) n++;
    return n;
  }

  renderActivationSection(num: number) {
    return (
      <section className="MpCheckout-section MpCheckout-section--activation">
        <header>
          <span className="MpCheckout-num">{num}</span>
          <h2>{this.t('checkout.activation_title') || 'Configuração do serviço'}</h2>
        </header>
        <p className="MpCheckout-section-hint">
          <i className="fas fa-info-circle" />{' '}
          {this.t('checkout.activation_hint') || 'Estes dados serão usados pelo administrador para ativar seu serviço após o pagamento.'}
        </p>
        {this.actFieldsByProduct.map((group: any) => (
          <div className="MpCheckout-actGroup" key={group.product_id}>
            <div className="MpCheckout-actGroup-head">
              <i className="fas fa-concierge-bell" />
              <span>{group.product_name}</span>
            </div>
            {group.fields.map((f: any) => (
              <div className="MpCheckout-field" key={f.id}>
                <label>
                  {f.label}
                  {f.required && <span className="MpCheckout-req">*</span>}
                  {f.instruction_image_url && (
                    <span className="MpTooltip" data-tooltip={(this.t('checkout.activation_manual') as unknown as string) || 'Ver manual'}>
                      <button
                        type="button"
                        className="MpCheckout-actField-manualBtn"
                        aria-label={(this.t('checkout.activation_manual') as unknown as string) || 'Ver manual'}
                        onclick={() => {
                          this.actManualOpen = { url: f.instruction_image_url, label: f.label };
                          m.redraw();
                        }}
                      >
                        <i className="fas fa-book-open" />
                      </button>
                    </span>
                  )}
                </label>
                {f.type === 'textarea' ? (
                  <textarea
                    className="MpCheckout-textarea"
                    rows="3"
                    required={f.required}
                    value={this.actValueMap[f.id] ?? ''}
                    oninput={(e: InputEvent) => {
                      this.actValueMap[f.id] = (e.target as HTMLTextAreaElement).value;
                    }}
                  />
                ) : (
                  <input
                    type="text"
                    className="MpCheckout-input"
                    required={f.required}
                    value={this.actValueMap[f.id] ?? ''}
                    oninput={(e: InputEvent) => {
                      this.actValueMap[f.id] = (e.target as HTMLInputElement).value;
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        ))}
        {this.actManualOpen && this.renderManualModal()}
      </section>
    );
  }

  renderManualModal() {
    const m2 = this.actManualOpen!;
    const close = () => {
      this.actManualOpen = null;
      m.redraw();
    };
    return (
      <div
        className="MpLightbox"
        onclick={close}
        onkeydown={(e: KeyboardEvent) => {
          if (e.key === 'Escape') close();
        }}
        tabindex="0"
        oncreate={(vnode: any) => vnode.dom.focus()}
      >
        <button
          type="button"
          className="MpLightbox-close"
          onclick={(e: Event) => {
            e.stopPropagation();
            close();
          }}
          title={(this.t('checkout.activation_manual_close') as unknown as string) || 'Fechar'}
        >
          <i className="fas fa-times" />
        </button>
        <img className="MpLightbox-img" src={m2.url} alt={m2.label} onclick={(e: Event) => e.stopPropagation()} />
        <div className="MpLightbox-counter">
          <i className="fas fa-book-open" /> {m2.label}
        </div>
      </div>
    );
  }

  async submit() {
    if (this.submitting) return;
    this.submitting = true;
    try {
      const activation_values = Object.entries(this.actValueMap)
        .map(([fid, val]) => ({ field_id: Number(fid), value: val }))
        .filter((v) => v.field_id > 0);
      const r = await api('POST', '/marketplace/checkout', {
        coupon_code: this.couponApplied?.code,
        gift_card_code: this.giftApplied?.code,
        billing: this.billing,
        notes: this.notes,
        age_confirmed: this.ageConfirmed,
        activation_values,
      });
      // Defesa contra open-redirect: só aceita Stripe Checkout (HTTPS) e
      // rotas internas (path-relative). Backend é trusted, mas o cliente faz
      // a navegação final — vale validar de novo aqui pra reduzir blast
      // radius caso a resposta seja manipulada (MITM, XSS de extensão, etc.).
      const stripeUrl = String(r.data?.stripe_url ?? '');
      if (stripeUrl && /^https:\/\/(checkout|billing)\.stripe\.com\//.test(stripeUrl)) {
        window.location.href = stripeUrl;
        return;
      }
      const redirect = String(r.data?.redirect ?? '');
      if (redirect && redirect.startsWith('/') && !redirect.startsWith('//')) {
        m.route.set(redirect);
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
          (this.t('checkout.error.already_owned_list', { items: e.response.duplicates.join(', ') }) ||
            'Você já possui: ' + e.response.duplicates.join(', ')) as any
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
