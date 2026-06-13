import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';

declare const m: any;

type BundleProduct = {
  id: number;
  name: string;
  price: number;
  type: string;
  package_name: string | null;
  quantity: number;
};

type Bundle = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  price: number;
  active: boolean;
  sort_order: number;
  created_at: string | null;
  products: BundleProduct[];
  products_total: number;
  hidden_in_shop?: boolean;
  hidden_reasons?: string[];
};

type ProductOpt = { id: number; name: string; price: number; type: string };

export default class BundlesView {
  bundles: Bundle[] = [];
  productOpts: ProductOpt[] = [];
  loading = true;
  creating = false;
  showForm = false;
  draft = this.emptyDraft();
  selectedProduct = 0;
  // null = criando novo bundle; id = editando o bundle existente
  editingId: number | null = null;

  emptyDraft() {
    return {
      name: '',
      description: '',
      image: '',
      price: 0,
      sort_order: 0,
      active: true,
      products: [] as Array<{ product_id: number; quantity: number }>,
    };
  }

  uploading = false;
  pendingFile: File | null = null;

  startEdit(b: Bundle) {
    this.editingId = b.id;
    this.draft = {
      name: b.name,
      description: b.description ?? '',
      image: b.image ?? '',
      price: b.price,
      sort_order: b.sort_order,
      active: b.active,
      products: b.products.map((p) => ({ product_id: p.id, quantity: p.quantity })),
    };
    this.pendingFile = null;
    this.showForm = true;
    m.redraw();
    // Scroll para o form ficar visível.
    requestAnimationFrame(() => {
      document.querySelector('.MpAdminForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  startCreate() {
    this.editingId = null;
    this.draft = this.emptyDraft();
    this.pendingFile = null;
    this.showForm = true;
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.bundles.' + k, vars);
  }

  oninit() {
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const [b, p] = await Promise.all([api('GET', '/marketplace/admin/bundles'), api('GET', '/marketplace/admin/products')]);
      this.bundles = b.data ?? [];
      this.productOpts = ((p.data ?? []) as any[])
        .filter((x: any) => !x.billing_cycle || x.billing_cycle === 'one_time')
        .map((x: any) => ({ id: x.id, name: x.name, price: x.price, type: x.type }));
    } catch (e) {
      // Falha ao listar — mantém [] mas loga pra admin saber que o backend
      // está com problema (antes era invisível e parecia "loja vazia").
      console.warn('[marketplace admin] bundles list failed:', e);
      this.bundles = [];
    }
    this.loading = false;
    m.redraw();
  }

  addProductToDraft() {
    if (!this.selectedProduct) return;
    if (this.draft.products.find((p) => p.product_id === this.selectedProduct)) return;
    this.draft.products.push({ product_id: this.selectedProduct, quantity: 1 });
    this.selectedProduct = 0;
  }

  async save() {
    if (this.creating) return;
    if (!this.draft.name.trim()) {
      app.alerts.show({ type: 'error' }, this.t('invalid_name') || 'Nome obrigatório');
      return;
    }
    if (this.draft.products.length < 2) {
      app.alerts.show({ type: 'error' }, this.t('min_two_products') || 'Bundle precisa de pelo menos 2 produtos');
      return;
    }
    if (this.draft.price <= 0) {
      app.alerts.show({ type: 'error' }, this.t('invalid_price') || 'Defina um preço maior que zero');
      return;
    }
    this.creating = true;
    try {
      let bundleId: number;
      if (this.editingId) {
        // PATCH no bundle existente — payload aceita products[] (sync)
        await api('PATCH', `/marketplace/admin/bundles/${this.editingId}`, this.draft);
        bundleId = this.editingId;
      } else {
        const r = await api('POST', '/marketplace/admin/bundles', this.draft);
        bundleId = r.data?.id;
      }
      // Upload de imagem (se houver arquivo selecionado) — após salvar.
      if (bundleId && this.pendingFile) {
        await this.uploadImage(bundleId, this.pendingFile);
      }
      app.alerts.show({ type: 'success' }, this.editingId ? this.t('updated') || 'Bundle atualizado' : this.t('created') || 'Bundle criado');
      this.draft = this.emptyDraft();
      this.pendingFile = null;
      this.editingId = null;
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

  async uploadImage(bundleId: number, file: File): Promise<string | null> {
    const fd = new FormData();
    fd.append('file', file);
    const apiUrl = (app.forum.attribute('apiUrl') || '/api') + `/marketplace/admin/bundles/${bundleId}/image`;
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'X-CSRF-Token': app.session.csrfToken },
      credentials: 'include',
      body: fd,
    });
    if (!res.ok) throw new Error('upload_failed');
    const json = await res.json();
    return json?.data?.image ?? null;
  }

  onFileSelect(file: File | null) {
    if (!file) {
      this.pendingFile = null;
      this.draft.image = '';
      return;
    }
    if (!/^image\//.test(file.type)) {
      app.alerts.show({ type: 'error' }, this.t('invalid_image') || 'Selecione uma imagem (jpg, png, gif, webp)');
      return;
    }
    this.pendingFile = file;
    // Preview local imediato via object URL
    this.draft.image = URL.createObjectURL(file);
    m.redraw();
  }

  async toggleActive(b: Bundle) {
    try {
      await api('PATCH', `/marketplace/admin/bundles/${b.id}`, { active: !b.active });
      b.active = !b.active;
      m.redraw();
    } catch (e: any) {
      const code = e?.response?.error || 'toggle_failed';
      app.alerts.show({ type: 'error' }, this.t('err_' + code) || this.t('error') || 'Erro');
    }
  }

  async remove(b: Bundle) {
    const ok = await confirmAsync({
      title: (this.t('confirm_delete_title') as unknown as string) || 'Excluir bundle',
      message: (this.t('confirm_delete') as unknown as string) || `Excluir o bundle "${b.name}"? Esta ação não pode ser desfeita.`,
      confirmLabel: (this.t('confirm_delete_action') as unknown as string) || 'Excluir',
      danger: true,
    });
    if (!ok) return;
    try {
      await api('DELETE', `/marketplace/admin/bundles/${b.id}`);
      this.bundles = this.bundles.filter((x) => x.id !== b.id);
      m.redraw();
    } catch (e: any) {
      const code = e?.response?.error || 'delete_failed';
      app.alerts.show({ type: 'error' }, this.t('err_' + code) || this.t('error') || 'Erro');
    }
  }

  formatMoney(v: number): string {
    const symbol = app.data.settings?.['marketplace.currency_symbol'] || 'R$';
    return `${symbol} ${Number(v).toFixed(2)}`;
  }

  /**
   * Warning visível na linha do bundle quando ele NÃO aparece na loja.
   * Mostra o motivo exato (toggle global desativado, produto inativo, etc)
   * pra admin saber o que ajustar.
   */
  renderHiddenWarning(reasons: string[]) {
    const labels: Record<string, string> = {
      bundle_inactive: (this.t('hidden_bundle_inactive') as unknown as string) || 'Bundle marcado como inativo',
      physical_disabled: (this.t('hidden_physical_disabled') as unknown as string) || 'Físico desativado',
      digital_disabled: (this.t('hidden_digital_disabled') as unknown as string) || 'Digital desativado',
      pool_disabled: (this.t('hidden_pool_disabled') as unknown as string) || 'Pool desativado',
      composer_disabled: (this.t('hidden_composer_disabled') as unknown as string) || 'Composer desativado',
      product_inactive: (this.t('hidden_product_inactive') as unknown as string) || 'Produto inativo',
    };

    return (
      <div className="MpBundleHidden" title={(this.t('hidden_in_shop_hint') as unknown as string) || 'Não aparece na loja'}>
        <i className="fas fa-eye-slash" />
        <div>
          <strong>{this.t('hidden_in_shop') || 'Oculto na loja'}</strong>
          <ul>
            {reasons.map((r) => {
              const [kind, name] = r.split(':');
              const label = labels[kind] || kind;
              return (
                <li key={r}>
                  {label}
                  {name ? ` — ${name}` : ''}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  }

  view() {
    return (
      <div className="MarketplaceAdmin-bundles">
        <div className="MarketplaceAdmin-pageHead">
          <div>
            <h2>{this.t('title') || 'Pacotes (bundles)'}</h2>
            <p className="MarketplaceAdmin-help">
              {this.t('help') ||
                'Combine 2 ou mais produtos one-time num pacote vendido por preço único. No checkout, o preço é rateado proporcionalmente entre os produtos do pacote.'}
            </p>
          </div>
          {!this.showForm && (
            <Button className="Button Button--primary" onclick={() => this.startCreate()}>
              <i className="fas fa-plus" /> {this.t('new') || 'Novo pacote'}
            </Button>
          )}
        </div>

        {this.showForm && this.renderForm()}

        {this.loading ? m(Skeleton, { variant: 'table', rows: 5 }) : this.bundles.length === 0 ? this.renderEmpty() : this.renderTable()}
      </div>
    );
  }

  renderForm() {
    const productMap = new Map(this.productOpts.map((p) => [p.id, p]));
    const draftListSum = this.draft.products.reduce((s, it) => {
      const p = productMap.get(it.product_id);
      return s + (p?.price ?? 0) * it.quantity;
    }, 0);
    const draftDiscount = draftListSum - this.draft.price;
    const draftDiscountPct = draftListSum > 0 ? Math.round((draftDiscount / draftListSum) * 100) : 0;

    return (
      <div className="MpAdminForm">
        <div className="MpAdminForm-head">
          <h3>
            <i className="fas fa-boxes" /> {this.editingId ? this.t('edit_title') || 'Editar pacote' : this.t('new_title') || 'Novo pacote'}
          </h3>
          <button
            type="button"
            className="MpAdminForm-close"
            onclick={() => {
              this.showForm = false;
              this.editingId = null;
            }}
          >
            <i className="fas fa-times" />
          </button>
        </div>

        {/* 1. Identificação */}
        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">1</span>
            {this.t('section_identity') || 'Identificação'}
          </legend>
          <div className="MpAdminForm-field">
            <label>{this.t('field_name') || 'Nome do pacote'}</label>
            <input
              className="FormControl"
              placeholder={(this.t('placeholder_name') as unknown as string) || 'ex.: Pacote Starter, Combo Premium'}
              value={this.draft.name}
              maxLength="180"
              oninput={(e: InputEvent) => {
                this.draft.name = (e.target as HTMLInputElement).value;
              }}
            />
            <small className="MpAdminForm-hint">
              <i className="fas fa-info-circle" />
              {this.t('hint_name') || 'Nome visível na loja. O slug é gerado automaticamente a partir desse nome.'}
            </small>
          </div>
          <div className="MpAdminForm-field">
            <label>{this.t('field_description') || 'Descrição (opcional)'}</label>
            <textarea
              className="FormControl"
              rows="2"
              placeholder={
                (this.t('placeholder_description') as unknown as string) || 'Linha curta explicando o que o cliente recebe ao comprar este pacote.'
              }
              value={this.draft.description}
              oninput={(e: InputEvent) => {
                this.draft.description = (e.target as HTMLTextAreaElement).value;
              }}
            />
          </div>
        </fieldset>

        {/* 2. Produtos */}
        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">2</span>
            {this.t('section_products') || 'Produtos do pacote'}
          </legend>
          <small className="MpAdminForm-hint" style="margin-bottom: 12px;">
            <i className="fas fa-info-circle" />
            {this.t('hint_products') || 'Selecione no mínimo 2 produtos one-time. Assinaturas não podem ser combinadas em pacotes.'}
          </small>

          <div className="MpAdminForm-pickerRow">
            <select
              className="FormControl"
              value={this.selectedProduct}
              onchange={(e: Event) => {
                this.selectedProduct = Number((e.target as HTMLSelectElement).value);
              }}
            >
              {[
                <option key="__static" value={0}>
                  {this.t('pick_product') || '— escolha um produto para adicionar —'}
                </option>,
                ...this.productOpts
                  .filter((p) => !this.draft.products.find((x) => x.product_id === p.id))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {this.formatMoney(p.price)}
                    </option>
                  )),
              ]}
            </select>
            <Button
              className="Button"
              disabled={!this.selectedProduct}
              onclick={() => {
                this.addProductToDraft();
                m.redraw();
              }}
            >
              <i className="fas fa-plus" /> {this.t('add_product') || 'Adicionar'}
            </Button>
          </div>

          {this.draft.products.length === 0 ? (
            <div className="MpAdminForm-emptyHint">
              <i className="fas fa-arrow-up" />
              {this.t('no_products_yet') || 'Adicione ao menos 2 produtos acima para montar o pacote.'}
            </div>
          ) : (
            <ul className="MpAdminForm-bundleList">
              {this.draft.products.map((bp, idx) => {
                const p = productMap.get(bp.product_id);
                if (!p) return null;
                return (
                  <li key={bp.product_id}>
                    <span className="MpAdminForm-bundleList-idx">{idx + 1}</span>
                    <span className="MpAdminForm-bundleList-name">{p.name}</span>
                    <span className="MpAdminForm-bundleList-price">{this.formatMoney(p.price)}</span>
                    <label className="MpAdminForm-bundleList-qty">
                      <small>{this.t('quantity') || 'Qtd'}</small>
                      <input
                        type="number"
                        min="1"
                        value={bp.quantity}
                        onchange={(e: Event) => {
                          bp.quantity = Math.max(1, Number((e.target as HTMLInputElement).value));
                          m.redraw();
                        }}
                      />
                    </label>
                    <span className="MpAdminForm-bundleList-subtotal">{this.formatMoney(p.price * bp.quantity)}</span>
                    <button
                      type="button"
                      className="MpAdminForm-bundleList-remove"
                      title={(this.t('remove') as unknown as string) || 'Remover'}
                      onclick={() => {
                        this.draft.products = this.draft.products.filter((x) => x.product_id !== bp.product_id);
                        m.redraw();
                      }}
                    >
                      <i className="fas fa-times" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>

        {/* 3. Preço */}
        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">3</span>
            {this.t('section_pricing') || 'Preço'}
          </legend>
          <div className="MpAdminForm-row MpAdminForm-row--2col">
            <div className="MpAdminForm-field">
              <label>{this.t('field_price') || 'Preço final do pacote'}</label>
              <div className="MpAdminForm-inputUnit">
                <input
                  className="FormControl"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  value={this.draft.price}
                  oninput={(e: InputEvent) => {
                    this.draft.price = Number((e.target as HTMLInputElement).value);
                  }}
                />
                <span>{app.data.settings?.['marketplace.currency_symbol'] || 'R$'}</span>
              </div>
              <small className="MpAdminForm-hint">
                <i className="fas fa-info-circle" />
                {this.t('hint_price') ||
                  'O cliente paga este valor uma única vez. O Stripe recebe N line items com preços rateados proporcionalmente.'}
              </small>
            </div>
            <div className="MpAdminForm-field">
              <label>{this.t('field_image') || 'Imagem (opcional)'}</label>
              <div className="MpAdminForm-uploader">
                {this.draft.image ? (
                  <div className="MpAdminForm-uploader-preview">
                    <img
                      src={
                        this.draft.image.startsWith('blob:') || this.draft.image.startsWith('http')
                          ? this.draft.image
                          : `/assets/marketplace/${this.draft.image}`
                      }
                      alt=""
                    />
                    <button
                      type="button"
                      className="MpAdminForm-uploader-remove"
                      title={(this.t('remove_image') as unknown as string) || 'Remover imagem'}
                      onclick={() => {
                        this.onFileSelect(null);
                      }}
                    >
                      <i className="fas fa-times" />
                    </button>
                  </div>
                ) : (
                  <label className="MpAdminForm-uploader-drop">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp"
                      onchange={(e: Event) => {
                        const f = (e.target as HTMLInputElement).files?.[0] ?? null;
                        this.onFileSelect(f);
                      }}
                      style="display: none"
                    />
                    <i className="fas fa-cloud-upload-alt" />
                    <strong>{this.t('upload_image') || 'Selecionar imagem'}</strong>
                    <small>{this.t('upload_hint') || 'JPG, PNG, GIF, WebP — máx 2MB'}</small>
                  </label>
                )}
              </div>
              <small className="MpAdminForm-hint">
                {this.t('hint_image') || 'Imagem mostrada no card e na página do pacote. Vazio = ícone padrão.'}
              </small>
            </div>
          </div>

          {/* Preview de economia */}
          <div className={'MpAdminForm-preview ' + (draftDiscount > 0 ? 'is-saving' : draftDiscount < 0 ? 'is-warn' : '')}>
            <i className={draftDiscount > 0 ? 'fas fa-tag' : 'fas fa-equals'} />
            <div className="MpAdminForm-preview-rows">
              <div>
                <span>{this.t('preview_list') || 'Soma de lista'}:</span>
                <strong>{this.formatMoney(draftListSum)}</strong>
              </div>
              <div>
                <span>{this.t('preview_bundle') || 'Preço do pacote'}:</span>
                <strong>{this.formatMoney(this.draft.price)}</strong>
              </div>
              <div>
                <span>{this.t('preview_savings') || 'Economia'}:</span>
                <strong>
                  {draftDiscount > 0
                    ? `${this.formatMoney(draftDiscount)} (${draftDiscountPct}%)`
                    : draftDiscount < 0
                      ? this.t('preview_overprice') || 'Preço acima da soma — confira'
                      : '—'}
                </strong>
              </div>
            </div>
          </div>
        </fieldset>

        {/* 4. Exibição (opcional) */}
        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">4</span>
            {this.t('section_display') || 'Exibição'}
            <small className="MpAdminForm-legendHint">{this.t('section_optional') || '(opcional)'}</small>
          </legend>
          <div className="MpAdminForm-field">
            <label>{this.t('field_sort') || 'Ordem de exibição'}</label>
            <input
              className="FormControl"
              type="number"
              placeholder="0"
              value={this.draft.sort_order}
              oninput={(e: InputEvent) => {
                this.draft.sort_order = Number((e.target as HTMLInputElement).value);
              }}
            />
            <small className="MpAdminForm-hint">{this.t('hint_sort') || 'Menor número aparece primeiro na seção de pacotes da loja.'}</small>
          </div>
        </fieldset>

        <div className="MpAdminForm-foot">
          <Button
            className="Button"
            onclick={() => {
              this.showForm = false;
              this.editingId = null;
            }}
            disabled={this.creating}
          >
            {this.t('cancel') || 'Cancelar'}
          </Button>
          <Button className="Button Button--primary" loading={this.creating} onclick={() => this.save()}>
            <i className="fas fa-check" /> {this.editingId ? this.t('save') || 'Salvar alterações' : this.t('create') || 'Criar pacote'}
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
            <th>{this.t('col_name') || 'Nome'}</th>
            <th>{this.t('col_products') || 'Produtos'}</th>
            <th>{this.t('col_list') || 'Soma'}</th>
            <th>{this.t('col_price') || 'Preço'}</th>
            <th>{this.t('col_savings') || 'Economia'}</th>
            <th>{this.t('col_active') || 'Ativo'}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {this.bundles.map((b) => {
            const savings = b.products_total - b.price;
            const pct = b.products_total > 0 ? Math.round((savings / b.products_total) * 100) : 0;
            return (
              <tr key={b.id} class={b.hidden_in_shop ? 'MpBundleRow--hidden' : ''}>
                <td>
                  <strong>{b.name}</strong>
                  <div>
                    <code className="MpAdmin-code">{b.slug}</code>
                  </div>
                  {b.hidden_in_shop && this.renderHiddenWarning(b.hidden_reasons || [])}
                </td>
                <td>
                  <ul className="MarketplaceAdmin-bundleProductsCol">
                    {b.products.map((p) => (
                      <li key={p.id}>
                        {p.name} {p.quantity > 1 && <small>×{p.quantity}</small>}
                      </li>
                    ))}
                  </ul>
                </td>
                <td>{this.formatMoney(b.products_total)}</td>
                <td>
                  <strong>{this.formatMoney(b.price)}</strong>
                </td>
                <td>
                  {savings > 0 ? (
                    <span className="MarketplaceAdmin-chip MarketplaceAdmin-chip--ok">
                      {this.formatMoney(savings)} · {pct}%
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td>
                  <label className="MarketplaceAdmin-switch">
                    <input type="checkbox" checked={b.active} onchange={() => this.toggleActive(b)} />
                    <span />
                  </label>
                </td>
                <td className="MarketplaceAdmin-rowActions">
                  <button
                    type="button"
                    className="Button Button--link"
                    title={(this.t('edit') as unknown as string) || 'Editar'}
                    onclick={() => this.startEdit(b)}
                  >
                    <i className="fas fa-pen" />
                  </button>
                  <button
                    type="button"
                    className="Button Button--link"
                    title={(this.t('delete') as unknown as string) || 'Excluir'}
                    onclick={() => this.remove(b)}
                  >
                    <i className="fas fa-trash" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  renderEmpty() {
    return (
      <EmptyState
        icon="fa-boxes"
        title={(this.t('empty_title') as unknown as string) || 'Nenhum pacote ainda'}
        description={
          (this.t('empty_hint') as unknown as string) ||
          'Crie pacotes combinando 2 ou mais produtos com preço único — ótimo pra "combos" e bundles promocionais.'
        }
        cta={{
          label: (this.t('create_first') as unknown as string) || 'Criar primeiro pacote',
          icon: 'fa-plus',
          onclick: () => this.startCreate(),
        }}
      />
    );
  }
}
