import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import Skeleton from '../../../common/components/Skeleton';

declare const m: any;

type GiftCard = {
  id: number;
  code: string;
  initial_amount: number;
  balance: number;
  status: string;
  recipient_email: string | null;
  delivered: boolean;
  created_at: string | null;
};

/**
 * Admin de gift cards: lista os cartoes, emite cortesias (ativo na hora, com
 * envio opcional de e-mail) e invalida (void) um cartao.
 */
export default class GiftCardsView {
  cards: GiftCard[] = [];
  loading = true;
  issuing = false;
  showForm = false;
  draft = { amount: '', recipient_email: '', recipient_name: '', message: '', send_email: false };

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.gift_cards.' + k, vars);
  }

  oninit() {
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/admin/gift-cards');
      this.cards = r.data ?? [];
    } catch (e) {
      this.cards = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async issue() {
    const amount = parseFloat(this.draft.amount || '0');
    if (!amount || amount <= 0 || this.issuing) return;
    this.issuing = true;
    try {
      await api('POST', '/marketplace/admin/gift-cards', {
        amount,
        recipient_email: this.draft.recipient_email.trim() || null,
        recipient_name: this.draft.recipient_name.trim() || null,
        message: this.draft.message.trim() || null,
        send_email: this.draft.send_email,
      });
      this.draft = { amount: '', recipient_email: '', recipient_name: '', message: '', send_email: false };
      this.showForm = false;
      await this.load();
    } catch (e: any) {
      const code = e?.response?.error ?? 'issue_failed';
      app.alerts.show({ type: 'error' }, this.t('errors.' + code));
    } finally {
      this.issuing = false;
      m.redraw();
    }
  }

  async void(c: GiftCard) {
    if (!confirm(this.t('confirm_void', { code: c.code }) as unknown as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/gift-cards/${c.id}`);
      await this.load();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('errors.issue_failed'));
    }
  }

  money(v: number) {
    const symbol = app.data.settings?.['marketplace.currency_symbol'] || 'R$';
    return `${symbol} ${Number(v).toFixed(2)}`;
  }

  view() {
    return (
      <div className="MarketplaceAdmin-giftcards">
        <div className="MarketplaceAdmin-pageHead">
          <div>
            <h3>{this.t('title')}</h3>
            <p className="MarketplaceAdmin-help">{this.t('help')}</p>
          </div>
          <Button className="Button Button--primary" onclick={() => (this.showForm = !this.showForm)}>
            <i className="fas fa-plus" /> {this.t('new')}
          </Button>
        </div>

        {this.showForm && this.renderForm()}

        {this.loading ? <Skeleton variant="table" rows={5} /> : this.cards.length === 0 ? this.renderEmpty() : this.renderTable()}
      </div>
    );
  }

  renderForm() {
    const d = this.draft;
    return (
      <div className="MpAdminForm">
        <div className="MpAdminForm-grid">
          <label>
            {this.t('field_amount')}
            <input className="FormControl" type="number" min="1" step="0.01" value={d.amount} oninput={(e: any) => (d.amount = e.target.value)} />
          </label>
          <label>
            {this.t('field_recipient_email')}
            <input className="FormControl" type="email" value={d.recipient_email} oninput={(e: any) => (d.recipient_email = e.target.value)} />
          </label>
          <label>
            {this.t('field_recipient_name')}
            <input className="FormControl" value={d.recipient_name} oninput={(e: any) => (d.recipient_name = e.target.value)} />
          </label>
        </div>
        <label>
          {this.t('field_message')}
          <textarea className="FormControl" rows={2} maxlength={500} value={d.message} oninput={(e: any) => (d.message = e.target.value)} />
        </label>
        <label className="MpAdminForm-check">
          <input type="checkbox" checked={d.send_email} onchange={(e: any) => (d.send_email = e.target.checked)} /> {this.t('field_send_email')}
        </label>
        <div className="MpAdminForm-actions">
          <Button className="Button Button--primary" loading={this.issuing} onclick={() => this.issue()}>
            {this.t('issue')}
          </Button>
          <Button className="Button" onclick={() => (this.showForm = false)}>
            {this.t('cancel')}
          </Button>
        </div>
      </div>
    );
  }

  renderEmpty() {
    return <p className="MarketplaceAdmin-help">{this.t('empty')}</p>;
  }

  renderTable() {
    return (
      <table className="MarketplaceAdmin-table">
        <thead>
          <tr>
            <th>{this.t('col_code')}</th>
            <th>{this.t('col_balance')}</th>
            <th>{this.t('col_status')}</th>
            <th>{this.t('col_recipient')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {this.cards.map((c) => (
            <tr key={c.id}>
              <td>
                <code>{c.code}</code>
              </td>
              <td>
                {this.money(c.balance)} / {this.money(c.initial_amount)}
              </td>
              <td>{this.t('status_' + c.status)}</td>
              <td>{c.recipient_email ?? '-'}</td>
              <td>
                {c.status !== 'void' && (
                  <Button className="Button Button--icon" icon="fas fa-ban" onclick={() => this.void(c)} title={extractTextSafe(this.t('void'))} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
}

function extractTextSafe(v: any): string {
  return typeof v === 'string' ? v : String(v ?? '');
}
