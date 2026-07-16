import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import ConfirmModal from '../../../common/components/ConfirmModal';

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
  showForm = false;
  // Lista de produtos para o seletor de escopo do cupom.
  products: Array<{ id: number; name: string }> = [];
  productsLoaded = false;
  productFilter = '';
  draft = {
    code: '',
    discount_type: 'percent' as 'percent' | 'fixed',
    discount_value: 10,
    product_scope: 'all' as 'all' | 'include' | 'exclude',
    product_ids: [] as number[],
    max_redemptions: 0,
    new_users_only: false,
    starts_at: '',
    expires_at: '',
    active: true,
  };

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.coupons.' + k, vars);
  }

  oninit() {
    this.load();
    this.loadProducts();
  }

  async loadProducts() {
    try {
      const r = await api('GET', '/marketplace/admin/products?limit=500');
      this.products = (r.data ?? []).map((p: any) => ({ id: Number(p.id), name: String(p.name) }));
    } catch {
      this.products = [];
    }
    this.productsLoaded = true;
    m.redraw();
  }

  toggleProduct(id: number, on: boolean) {
    if (on) {
      if (!this.draft.product_ids.includes(id)) this.draft.product_ids.push(id);
    } else {
      this.draft.product_ids = this.draft.product_ids.filter((x) => x !== id);
    }
  }

  /** Seletor de escopo + lista filtrável de produtos (só quando não é "todos"). */
  renderProductScope() {
    const q = this.productFilter.trim().toLowerCase();
    const filtered = q ? this.products.filter((p) => p.name.toLowerCase().includes(q)) : this.products;
    return (
      <fieldset className="MpAdminForm-section">
        <legend>
          <span className="MpAdminForm-num">5</span>
          {this.t('section_products') || 'Restrição por produto'}
          <small className="MpAdminForm-legendHint">{this.t('section_products_optional') || '(opcional)'}</small>
        </legend>
        <div className="MpAdminForm-field">
          <label>{this.t('field_scope') || 'Onde o cupom vale'}</label>
          <select
            className="FormControl"
            value={this.draft.product_scope}
            onchange={(e: Event) => {
              this.draft.product_scope = (e.target as HTMLSelectElement).value as any;
            }}
          >
            <option value="all">{this.t('scope_all') || 'Todos os produtos'}</option>
            <option value="include">{this.t('scope_include') || 'Apenas os produtos selecionados'}</option>
            <option value="exclude">{this.t('scope_exclude') || 'Todos, exceto os selecionados'}</option>
          </select>
          <small className="MpAdminForm-hint">
            <i className="fas fa-info-circle" />
            {this.t('hint_scope') || 'O desconto incide só nos itens elegíveis do carrinho. Se nenhum item elegível, o cupom não aplica.'}
          </small>
        </div>

        {this.draft.product_scope !== 'all' && (
          <div className="MpAdminForm-field">
            <input
              className="FormControl"
              placeholder={(this.t('filter_products') as unknown as string) || 'Filtrar produtos…'}
              value={this.productFilter}
              oninput={(e: InputEvent) => {
                this.productFilter = (e.target as HTMLInputElement).value;
              }}
            />
            <div className="MpCouponProducts">
              {!this.productsLoaded ? (
                <p className="MpAdminForm-hint">{this.t('loading') || 'Carregando…'}</p>
              ) : filtered.length === 0 ? (
                <p className="MpAdminForm-hint">{this.t('no_products') || 'Nenhum produto.'}</p>
              ) : (
                filtered.map((p) => (
                  <label className="MpCouponProducts-item" key={p.id}>
                    <input
                      type="checkbox"
                      checked={this.draft.product_ids.includes(p.id)}
                      onchange={(e: Event) => this.toggleProduct(p.id, (e.target as HTMLInputElement).checked)}
                    />
                    <span>{p.name}</span>
                  </label>
                ))
              )}
            </div>
            <small className="MpAdminForm-hint">
              {this.t('selected_count', { count: this.draft.product_ids.length }) || `${this.draft.product_ids.length} selecionado(s)`}
            </small>
          </div>
        )}
      </fieldset>
    );
  }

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
      app.alerts.show({ type: 'error' }, this.t('invalid_code') || 'Código obrigatório');
      return;
    }
    this.creating = true;
    try {
      await api('POST', '/marketplace/admin/coupons', this.draft);
      app.alerts.show({ type: 'success' }, this.t('created') || 'Cupom criado');
      this.resetDraft();
      this.showForm = false;
      await this.load();
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      app.alerts.show({ type: 'error' }, this.t('err_' + err) || this.t('error') || 'Erro');
    } finally {
      this.creating = false;
      m.redraw();
    }
  }

  resetDraft() {
    this.draft = {
      code: '',
      discount_type: 'percent',
      discount_value: 10,
      product_scope: 'all',
      product_ids: [],
      max_redemptions: 0,
      new_users_only: false,
      starts_at: '',
      expires_at: '',
      active: true,
    };
    this.productFilter = '';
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

  remove(c: Coupon) {
    app.modal.show(ConfirmModal as any, {
      title: (this.t('confirm_delete_title') as unknown as string) || 'Excluir cupom',
      message: (this.t('confirm_delete') as unknown as string) || `Excluir o cupom ${c.code}? Esta ação não pode ser desfeita.`,
      confirmLabel: (this.t('confirm_delete_action') as unknown as string) || 'Excluir',
      danger: true,
      onConfirm: async () => {
        try {
          await api('DELETE', `/marketplace/admin/coupons/${c.id}`);
          this.coupons = this.coupons.filter((x) => x.id !== c.id);
          m.redraw();
        } catch {
          app.alerts.show({ type: 'error' }, this.t('error') || 'Erro');
        }
      },
    });
  }

  formatValue(c: Coupon): string {
    if (c.discount_type === 'percent') return `${c.discount_value}%`;
    const symbol = app.data.settings?.['marketplace.currency_symbol'] || 'R$';
    return `${symbol} ${Number(c.discount_value).toFixed(2)}`;
  }

  formatDate(iso: string | null): string {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  // Preview do que o cliente vai ver: texto explicando o desconto.
  previewText(): string {
    const v = this.draft.discount_value;
    if (this.draft.discount_type === 'percent') {
      return (this.t('preview_percent', { value: v }) as any) || `${v}% de desconto no subtotal`;
    }
    const symbol = app.data.settings?.['marketplace.currency_symbol'] || 'R$';
    return (this.t('preview_fixed', { value: `${symbol} ${v.toFixed(2)}` }) as any) || `${symbol} ${v.toFixed(2)} de desconto no subtotal`;
  }

  view() {
    return (
      <div className="MarketplaceAdmin-coupons">
        <div className="MarketplaceAdmin-pageHead">
          <div>
            <h2>{this.t('title') || 'Cupons de desconto'}</h2>
            <p className="MarketplaceAdmin-help">
              {this.t('help') ||
                'Cupons sincronizam com o Stripe automaticamente - funcionam em pedidos one-time E em assinaturas (zera só a primeira fatura quando duration=once).'}
            </p>
          </div>
          {!this.showForm && (
            <Button
              className="Button Button--primary"
              onclick={() => {
                this.showForm = true;
                this.resetDraft();
              }}
            >
              <i className="fas fa-plus" /> {this.t('new') || 'Novo cupom'}
            </Button>
          )}
        </div>

        {this.showForm && this.renderForm()}

        {this.loading ? <Skeleton variant="table" rows={5} /> : this.coupons.length === 0 ? this.renderEmpty() : this.renderTable()}
      </div>
    );
  }

  renderForm() {
    return (
      <div className="MpAdminForm">
        <div className="MpAdminForm-head">
          <h3>
            <i className="fas fa-ticket-alt" /> {this.t('new_title') || 'Novo cupom'}
          </h3>
          <button
            type="button"
            className="MpAdminForm-close"
            onclick={() => {
              this.showForm = false;
            }}
            title={(this.t('close') as unknown as string) || 'Fechar'}
          >
            <i className="fas fa-times" />
          </button>
        </div>

        {/* Section 1: Identificação */}
        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">1</span>
            {this.t('section_identity') || 'Identificação'}
          </legend>
          <div className="MpAdminForm-field">
            <label>{this.t('field_code') || 'Código do cupom'}</label>
            <input
              className="FormControl"
              placeholder={(this.t('placeholder_code') as unknown as string) || 'ex.: BEMVINDO10, BLACKFRIDAY'}
              value={this.draft.code}
              maxLength="60"
              oninput={(e: InputEvent) => {
                this.draft.code = (e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
              }}
            />
            <small className="MpAdminForm-hint">
              <i className="fas fa-info-circle" />
              {this.t('hint_code') ||
                'Apenas letras maiúsculas, números, hífen e underline. 3-60 caracteres. É o que o cliente vai digitar no checkout.'}
            </small>
          </div>
        </fieldset>

        {/* Section 2: Desconto */}
        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">2</span>
            {this.t('section_discount') || 'Desconto'}
          </legend>
          <div className="MpAdminForm-row MpAdminForm-row--2col">
            <div className="MpAdminForm-field">
              <label>{this.t('field_type') || 'Tipo'}</label>
              <select
                className="FormControl"
                value={this.draft.discount_type}
                onchange={(e: Event) => {
                  this.draft.discount_type = (e.target as HTMLSelectElement).value as any;
                }}
              >
                <option value="percent">{this.t('type_percent') || 'Percentual (%)'}</option>
                <option value="fixed">{this.t('type_fixed') || 'Valor fixo'}</option>
              </select>
              <small className="MpAdminForm-hint">
                {this.draft.discount_type === 'percent'
                  ? this.t('hint_percent') || 'Aplica X% de desconto sobre o subtotal.'
                  : this.t('hint_fixed') || 'Subtrai um valor fixo do subtotal (na moeda da loja).'}
              </small>
            </div>
            <div className="MpAdminForm-field">
              <label>{this.draft.discount_type === 'percent' ? this.t('field_percent') || 'Percentual' : this.t('field_amount') || 'Valor'}</label>
              <div className="MpAdminForm-inputUnit">
                <input
                  className="FormControl"
                  type="number"
                  min="0"
                  step={this.draft.discount_type === 'percent' ? '1' : '0.01'}
                  max={this.draft.discount_type === 'percent' ? '100' : undefined}
                  placeholder={this.draft.discount_type === 'percent' ? '10' : '50.00'}
                  value={this.draft.discount_value}
                  oninput={(e: InputEvent) => {
                    this.draft.discount_value = Number((e.target as HTMLInputElement).value);
                  }}
                />
                <span>{this.draft.discount_type === 'percent' ? '%' : app.data.settings?.['marketplace.currency_symbol'] || 'R$'}</span>
              </div>
            </div>
          </div>

          <div className="MpAdminForm-preview">
            <i className="fas fa-eye" />
            <strong>{this.t('preview') || 'Preview'}:</strong>
            <span>{this.previewText()}</span>
          </div>
        </fieldset>

        {/* Section 3: Regras de uso */}
        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">3</span>
            {this.t('section_rules') || 'Regras de uso'}
          </legend>
          <div className="MpAdminForm-row MpAdminForm-row--2col">
            <div className="MpAdminForm-field">
              <label>{this.t('field_max') || 'Limite total de usos'}</label>
              <input
                className="FormControl"
                type="number"
                min="0"
                placeholder="0"
                value={this.draft.max_redemptions}
                oninput={(e: InputEvent) => {
                  this.draft.max_redemptions = Number((e.target as HTMLInputElement).value);
                }}
              />
              <small className="MpAdminForm-hint">
                <i className="fas fa-info-circle" />
                {this.t('hint_max') || '0 = ilimitado. Se definido, o cupom é desativado automaticamente após esse número de usos.'}
              </small>
            </div>
            <div className="MpAdminForm-field MpAdminForm-field--check">
              <label className="MpAdminForm-checkLabel">
                <input
                  type="checkbox"
                  checked={this.draft.new_users_only}
                  onchange={(e: Event) => {
                    this.draft.new_users_only = (e.target as HTMLInputElement).checked;
                  }}
                />
                <strong>{this.t('field_new_users') || 'Apenas novos usuários'}</strong>
              </label>
              <small className="MpAdminForm-hint">
                <i className="fas fa-info-circle" />
                {this.t('hint_new_users') || 'Restringe o cupom a clientes que ainda não fizeram nenhum pedido pago. Convidados não podem usar.'}
              </small>
            </div>
          </div>
        </fieldset>

        {/* Section 4: Validade */}
        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">4</span>
            {this.t('section_window') || 'Janela de validade'}
            <small className="MpAdminForm-legendHint">{this.t('section_window_optional') || '(opcional)'}</small>
          </legend>
          <div className="MpAdminForm-row MpAdminForm-row--2col">
            <div className="MpAdminForm-field">
              <label>{this.t('field_starts') || 'Início'}</label>
              <input
                className="FormControl"
                type="datetime-local"
                value={this.draft.starts_at}
                oninput={(e: InputEvent) => {
                  this.draft.starts_at = (e.target as HTMLInputElement).value;
                }}
              />
              <small className="MpAdminForm-hint">{this.t('hint_starts') || 'Vazio = vale desde já.'}</small>
            </div>
            <div className="MpAdminForm-field">
              <label>{this.t('field_expires') || 'Expiração'}</label>
              <input
                className="FormControl"
                type="datetime-local"
                value={this.draft.expires_at}
                oninput={(e: InputEvent) => {
                  this.draft.expires_at = (e.target as HTMLInputElement).value;
                }}
              />
              <small className="MpAdminForm-hint">{this.t('hint_expires') || 'Vazio = sem prazo de expiração.'}</small>
            </div>
          </div>
        </fieldset>

        {/* Section 5: Restrição por produto */}
        {this.renderProductScope()}

        {/* Footer */}
        <div className="MpAdminForm-foot">
          <Button
            className="Button"
            onclick={() => {
              this.showForm = false;
            }}
            disabled={this.creating}
          >
            {this.t('cancel') || 'Cancelar'}
          </Button>
          <Button className="Button Button--primary" loading={this.creating} onclick={() => this.create()}>
            <i className="fas fa-check" /> {this.t('create') || 'Criar cupom'}
          </Button>
        </div>
      </div>
    );
  }

  renderTable() {
    return (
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
              <td>
                <code className="MpAdmin-code">{c.code}</code>
              </td>
              <td>
                <strong>{this.formatValue(c)}</strong>
              </td>
              <td>
                {c.times_redeemed}
                {c.max_redemptions > 0 ? ` / ${c.max_redemptions}` : ''}
              </td>
              <td>
                {c.new_users_only && (
                  <span className="MarketplaceAdmin-chip">
                    <i className="fas fa-user-plus" /> {this.t('chip_new') || 'Novos usuários'}
                  </span>
                )}
              </td>
              <td>
                {this.formatDate(c.starts_at)} → {this.formatDate(c.expires_at)}
              </td>
              <td>
                {c.stripe_coupon_id ? (
                  <span className="MarketplaceAdmin-chip MarketplaceAdmin-chip--ok">
                    <i className="fas fa-check" /> {this.t('chip_synced')}
                  </span>
                ) : (
                  <span className="MarketplaceAdmin-chip MarketplaceAdmin-chip--warn">
                    <i className="fas fa-exclamation-triangle" /> —
                  </span>
                )}
              </td>
              <td>
                <label className="MarketplaceAdmin-switch">
                  <input type="checkbox" checked={c.active} onchange={() => this.toggleActive(c)} />
                  <span />
                </label>
              </td>
              <td>
                <button type="button" className="Button Button--link" title={this.t('delete') as unknown as string} onclick={() => this.remove(c)}>
                  <i className="fas fa-trash" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  renderEmpty() {
    return (
      <EmptyState
        icon="fa-ticket-alt"
        title={(this.t('empty_title') as unknown as string) || 'Nenhum cupom ainda'}
        description={
          (this.t('empty_hint') as unknown as string) ||
          'Crie seu primeiro cupom para oferecer descontos no checkout. Os cupons são sincronizados com o Stripe automaticamente.'
        }
        cta={{
          label: (this.t('create_first') as unknown as string) || 'Criar primeiro cupom',
          icon: 'fa-plus',
          onclick: () => {
            this.showForm = true;
            this.resetDraft();
          },
        }}
      />
    );
  }
}
