import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type Card = {
  id: number;
  code: string | null;
  initial_amount: number;
  balance: number;
  status: string;
  recipient_email: string | null;
  delivered: boolean;
  created_at: string | null;
};

/**
 * "Gift cards": compra de um vale-presente (valor + destinatario) que sai por
 * uma Stripe Session dedicada, e a lista dos que o usuario ja comprou (status
 * e saldo).
 */
export default class GiftCardsPage extends Page {
  loading = true;
  cards: Card[] = [];
  buying = false;
  form = { amount: '', recipient_email: '', recipient_name: '', message: '' };

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    if (!loginGuard()) return;
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.gift_cards.' + k, vars);
  }

  enabled(): boolean {
    return app.forum.attribute('marketplace_giftcards_enabled') !== false;
  }

  allowCustom(): boolean {
    return app.forum.attribute('marketplace_giftcard_allow_custom') !== false;
  }

  presets(): number[] {
    const raw = app.forum.attribute('marketplace_giftcard_presets') as any;
    return Array.isArray(raw) ? raw.map((x: any) => Number(x)).filter((n: number) => n > 0) : [];
  }

  pageTitle(): string {
    return String(app.forum.attribute('marketplace_giftcard_page_title') || '').trim() || (extractText(this.t('title')) as string);
  }

  pageDesc(): string {
    return String(app.forum.attribute('marketplace_giftcard_page_desc') || '').trim() || (extractText(this.t('buy_hint')) as string);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await apiPreload('gift_cards', '/marketplace/gift-cards/mine');
      this.cards = r.data ?? [];
    } catch (e) {
      this.cards = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async buy() {
    const amount = parseFloat(this.form.amount || '0');
    if (!amount || amount <= 0 || this.buying) return;
    this.buying = true;
    try {
      const r = await api('POST', '/marketplace/gift-cards/purchase', {
        amount,
        recipient_email: this.form.recipient_email.trim() || null,
        recipient_name: this.form.recipient_name.trim() || null,
        message: this.form.message.trim() || null,
      });
      const url = String(r.data?.stripe_url ?? '');
      if (url && /^https:\/\/(checkout|billing)\.stripe\.com\//.test(url)) {
        window.location.href = url;
        return;
      }
      await this.load();
    } catch (e: any) {
      const code = e?.response?.error ?? 'buy_failed';
      app.alerts.show({ type: 'error' }, this.t('errors.' + code));
    } finally {
      this.buying = false;
      m.redraw();
    }
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));

    return (
      <div className="MpAccount MpGiftCards">
        {MpNavHelper()}
        <header className="MpAccount-header">
          <div className="MpAccount-headerTitle">
            <h1>{this.pageTitle()}</h1>
          </div>
        </header>

        <section className="MpAccount-section">
          {this.enabled() ? this.renderForm() : <p className="MpWishlist-empty">{this.t('unavailable')}</p>}

          <h3 className="MpGiftCards-listTitle">{this.t('mine_title')}</h3>
          {this.loading ? (
            <div className="MpGiftCards-list MpSkel-mirror" aria-hidden="true">
              {[0, 1].map((i) => (
                <div className="MpGiftCards-card" key={String(i)}>
                  <div className="MpGiftCards-cardTop">
                    <div className="MpSkel MpSkel--line MpSkel--tx-md" />
                    <div className="MpSkel MpSkel--chip MpSkel--chip-sm MpSkel--pushRight" />
                  </div>
                  <div className="MpGiftCards-cardBody">
                    <div className="MpSkel MpSkel--price" />
                    <div className="MpSkel MpSkel--line MpSkel--tx-sm" />
                  </div>
                </div>
              ))}
            </div>
          ) : this.cards.length === 0 ? (
            <p className="MpWishlist-empty">{this.t('mine_empty')}</p>
          ) : (
            <div className="MpGiftCards-list">{this.cards.map((c) => this.renderCard(c))}</div>
          )}
        </section>
      </div>
    );
  }

  renderForm() {
    const f = this.form;
    const presets = this.presets();
    const selected = parseFloat(f.amount || '0');
    return (
      <div className="MpGiftCards-buy">
        <p className="MpGiftCards-hint">{this.pageDesc()}</p>

        {presets.length > 0 && (
          <div className="MpGiftCards-presets">
            {presets.map((amt) => (
              <button
                type="button"
                key={amt}
                className={'MpGiftCards-preset' + (selected === amt ? ' is-active' : '')}
                onclick={() => (f.amount = String(amt))}
              >
                {formatMoney(amt)}
              </button>
            ))}
          </div>
        )}

        <div className="MpGiftCards-buyRow">
          {this.allowCustom() && (
            <label>
              {this.t('field_amount')}
              <input className="FormControl" type="number" min="1" step="0.01" value={f.amount} oninput={(e: any) => (f.amount = e.target.value)} />
            </label>
          )}
          <label>
            {this.t('field_recipient_email')}
            <input
              className="FormControl"
              type="email"
              placeholder="opcional"
              value={f.recipient_email}
              oninput={(e: any) => (f.recipient_email = e.target.value)}
            />
          </label>
          <label>
            {this.t('field_recipient_name')}
            <input
              className="FormControl"
              value={f.recipient_name}
              placeholder="opcional"
              oninput={(e: any) => (f.recipient_name = e.target.value)}
            />
          </label>
        </div>
        <label className="MpGiftCards-msgLabel">
          {this.t('field_message')}
          <textarea className="FormControl" rows={2} maxlength={500} value={f.message} oninput={(e: any) => (f.message = e.target.value)} />
        </label>
        <Button
          className="Button Button--primary"
          icon="fas fa-gift"
          loading={this.buying}
          disabled={!(parseFloat(f.amount) > 0)}
          onclick={() => this.buy()}
        >
          {this.t('buy')}
        </Button>
      </div>
    );
  }

  renderCard(c: Card) {
    return (
      <div className={'MpGiftCards-card is-' + c.status} key={c.id}>
        <div className="MpGiftCards-cardTop">
          <code className="MpGiftCards-code">{c.code ?? this.t('status_' + c.status)}</code>
          <span className={'MpGiftCards-status is-' + c.status}>{this.t('status_' + c.status)}</span>
        </div>
        <div className="MpGiftCards-cardBody">
          <span className="MpGiftCards-balance">{formatMoney(c.balance)}</span>
          <small>
            {this.t('of')} {formatMoney(c.initial_amount)}
          </small>
        </div>
        {c.recipient_email && <div className="MpGiftCards-recipient">{this.t('sent_to', { email: c.recipient_email })}</div>}
      </div>
    );
  }
}
