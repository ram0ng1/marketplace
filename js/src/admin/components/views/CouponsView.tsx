import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';

declare const m: any;

type Coupon = {
  id: number;
  code: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  max_redemptions: number;
  times_redeemed: number;
  new_users_only: boolean;
  active: boolean;
  starts_at: string | null;
  expires_at: string | null;
  stripe_coupon_id: string | null;
  created_at: string | null;
};

export default class CouponsView {
  coupons: Coupon[] = [];
  loading = true;
  creating = false;
  draft = {
    code: '',
    discount_type: 'percent' as 'percent' | 'fixed',
    discount_value: 10,
    max_redemptions: 0,
    new_users_only: false,
    starts_at: '',
    expires_at: '',
    active: true,
  };

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.coupons.' + k, vars);
  }

  oninit() { this.load(); }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/admin/coupons');
      this.coupons = r.data ?? [];
    } catch {
      this.coupons = [];
    }
    this.loading = false;
    m.redraw();
  }

  async create() {
    if (this.creating) return;
    if (!this.draft.code.trim()) {
      app.alerts.show({ type: 'error' }, this.t('invalid_code') || 'Código inválido');
      return;
    }
    this.creating = true;
    try {
      await api('POST', '/marketplace/admin/coupons', this.draft);
      app.alerts.show({ type: 'success' }, this.t('created') || 'Cupom criado');
      this.draft.code = '';
      await this.load();
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      app.alerts.show({ type: 'error' }, this.t('err_' + err) || this.t('error') || 'Erro ao criar');
    } finally {
      this.creating = false;
      m.redraw();
    }
  }

  async toggleActive(c: Coupon) {
    try {
      await api('PATCH', `/marketplace/admin/coupons/${c.id}`, { active: !c.active });
      c.active = !c.active;
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error') || 'Erro');
    }
  }

  async remove(c: Coupon) {
    if (!window.confirm(this.t('confirm_delete') || 'Deletar cupom?')) return;
    try {
      await api('DELETE', `/marketplace/admin/coupons/${c.id}`);
      this.coupons = this.coupons.filter((x) => x.id !== c.id);
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error') || 'Erro');
    }
  }

  formatValue(c: Coupon): string {
    if (c.discount_type === 'percent') return `${c.discount_value}%`;
    const symbol = app.data.settings?.['marketplace.currency_symbol'] || 'R$';
    return `${symbol} ${Number(c.discount_value).toFixed(2)}`;
  }

  formatDate(iso: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  }

  view() {
    return (
      <>
        <h2>{this.t('title') || 'Cupons'}</h2>
        <p className="MarketplaceAdmin-help">{this.t('help') || 'Cupons sincronizam com o Stripe automaticamente para funcionar em pedidos one-time E assinaturas.'}</p>

        <div className="MarketplaceAdmin-couponForm">
          <div className="MarketplaceAdmin-couponForm-row">
            <input
              className="FormControl"
              placeholder={this.t('code') as string || 'Código (ex.: BEMVINDO10)'}
              value={this.draft.code}
              oninput={(e: InputEvent) => { this.draft.code = (e.target as HTMLInputElement).value.toUpperCase(); }}
            />
            <select
              className="FormControl"
              value={this.draft.discount_type}
              onchange={(e: Event) => { this.draft.discount_type = (e.target as HTMLSelectElement).value as any; }}
            >
              <option value="percent">{this.t('type_percent') || '% desconto'}</option>
              <option value="fixed">{this.t('type_fixed') || 'Valor fixo'}</option>
            </select>
            <input
              className="FormControl"
              type="number"
              min="0"
              step="0.01"
              placeholder={this.t('value') as string || 'Valor'}
              value={this.draft.discount_value}
              oninput={(e: InputEvent) => { this.draft.discount_value = Number((e.target as HTMLInputElement).value); }}
            />
            <input
              className="FormControl"
              type="number"
              min="0"
              placeholder={this.t('max_redemptions') as string || 'Usos máx. (0=ilimitado)'}
              value={this.draft.max_redemptions}
              oninput={(e: InputEvent) => { this.draft.max_redemptions = Number((e.target as HTMLInputElement).value); }}
            />
          </div>
          <div className="MarketplaceAdmin-couponForm-row">
            <label className="MarketplaceAdmin-couponForm-check">
              <input
                type="checkbox"
                checked={this.draft.new_users_only}
                onchange={(e: Event) => { this.draft.new_users_only = (e.target as HTMLInputElement).checked; }}
              />
              {this.t('new_users_only') || 'Apenas novos usuários (primeiro pedido)'}
            </label>
            <input
              className="FormControl"
              type="datetime-local"
              placeholder={this.t('starts_at') as string || 'Início'}
              value={this.draft.starts_at}
              oninput={(e: InputEvent) => { this.draft.starts_at = (e.target as HTMLInputElement).value; }}
            />
            <input
              className="FormControl"
              type="datetime-local"
              placeholder={this.t('expires_at') as string || 'Expira em'}
              value={this.draft.expires_at}
              oninput={(e: InputEvent) => { this.draft.expires_at = (e.target as HTMLInputElement).value; }}
            />
            <Button
              className="Button Button--primary"
              loading={this.creating}
              onclick={() => this.create()}
            >
              <i className="fas fa-plus" /> {this.t('create') || 'Criar cupom'}
            </Button>
          </div>
        </div>

        {this.loading ? (
          <LoadingIndicator />
        ) : this.coupons.length === 0 ? (
          <div className="MarketplaceAdmin-empty">
            <p>{this.t('empty') || 'Nenhum cupom cadastrado.'}</p>
          </div>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('col_code') || 'Código'}</th>
                <th>{this.t('col_value') || 'Desconto'}</th>
                <th>{this.t('col_usage') || 'Usos'}</th>
                <th>{this.t('col_rules') || 'Regras'}</th>
                <th>{this.t('col_window') || 'Validade'}</th>
                <th>{this.t('col_stripe') || 'Stripe'}</th>
                <th>{this.t('col_active') || 'Ativo'}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.coupons.map((c) => (
                <tr key={c.id}>
                  <td><code>{c.code}</code></td>
                  <td>{this.formatValue(c)}</td>
                  <td>{c.times_redeemed}{c.max_redemptions > 0 ? ` / ${c.max_redemptions}` : ''}</td>
                  <td>
                    {c.new_users_only && (
                      <span className="MarketplaceAdmin-chip"><i className="fas fa-user-plus" /> {this.t('chip_new') || 'Novos usuários'}</span>
                    )}
                  </td>
                  <td>
                    {this.formatDate(c.starts_at)} → {this.formatDate(c.expires_at)}
                  </td>
                  <td>
                    {c.stripe_coupon_id
                      ? <span className="MarketplaceAdmin-chip MarketplaceAdmin-chip--ok"><i className="fas fa-check" /> OK</span>
                      : <span className="MarketplaceAdmin-chip MarketplaceAdmin-chip--warn"><i className="fas fa-exclamation-triangle" /> —</span>}
                  </td>
                  <td>
                    <label className="MarketplaceAdmin-switch">
                      <input
                        type="checkbox"
                        checked={c.active}
                        onchange={() => this.toggleActive(c)}
                      />
                      <span />
                    </label>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="Button Button--link"
                      title={this.t('delete') as string}
                      onclick={() => this.remove(c)}
                    >
                      <i className="fas fa-trash" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }
}
