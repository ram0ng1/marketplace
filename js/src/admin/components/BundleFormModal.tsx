import app from 'flarum/admin/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';

declare const m: any;

type ProductOpt = { id: number; name: string; price: number; type: string };

type BundleProduct = { id: number; quantity: number };

type Bundle = {
  id: number;
  name: string;
  description: string | null;
  image: string | null;
  price: number;
  active: boolean;
  sort_order: number;
  products: Array<{ id: number; quantity: number }>;
};

interface Attrs extends IInternalModalAttrs {
  bundle: Bundle | null;
  productOpts: ProductOpt[];
  onSaved: () => void;
}

type Draft = {
  name: string;
  description: string;
  image: string;
  price: number;
  sort_order: number;
  active: boolean;
  products: Array<{ product_id: number; quantity: number }>;
};

/**
 * Modal de criação/edição de pacote (bundle). Combina 2+ produtos one-time
 * num preço único; o checkout rateia o valor proporcionalmente entre os
 * itens. Reusa o picker de produtos, o preview de economia e o uploader de
 * imagem do editor antigo, agora dentro do shell uniforme de modal.
 */
export default class BundleFormModal extends Modal<Attrs> {
  draft: Draft = this.emptyDraft();
  selectedProduct = 0;
  pendingFile: File | null = null;
  saving = false;

  emptyDraft(): Draft {
    return {
      name: '',
      description: '',
      image: '',
      price: 0,
      sort_order: 0,
      active: true,
      products: [],
    };
  }

  oninit(vnode: Mithril.Vnode<Attrs, this>) {
    super.oninit(vnode);
    const b = this.attrs.bundle;
    if (b) {
      this.draft = {
        name: b.name,
        description: b.description ?? '',
        image: b.image ?? '',
        price: b.price,
        sort_order: b.sort_order,
        active: b.active,
        products: (b.products || []).map((p: BundleProduct) => ({ product_id: p.id, quantity: p.quantity })),
      };
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.bundles.' + k, vars);
  }

  className() {
    return 'Modal--large MpAdminModal MpAdminModal--lg BundleFormModal';
  }

  title() {
    return this.attrs.bundle ? this.t('edit_title') || 'Editar pacote' : this.t('new_title') || 'Novo pacote';
  }

  formatMoney(v: number): string {
    const symbol = app.data.settings?.['marketplace.currency_symbol'] || 'R$';
    return `${symbol} ${Number(v).toFixed(2)}`;
  }

  content() {
    const productMap = new Map(this.attrs.productOpts.map((p) => [p.id, p]));
    const draftListSum = this.draft.products.reduce((s, it) => {
      const p = productMap.get(it.product_id);
      return s + (p?.price ?? 0) * it.quantity;
    }, 0);
    const draftDiscount = draftListSum - this.draft.price;
    const draftDiscountPct = draftListSum > 0 ? Math.round((draftDiscount / draftListSum) * 100) : 0;

    return (
      <div className="MpAdminModal-inner">
        <div className="Modal-body">
          <div className="MpForm">
            <div className="MpForm-section">
              <span className="MpForm-sectionTitle">{this.t('section_identity') || 'Identificação'}</span>
              <div className="MpForm-field">
                <label>{this.t('field_name') || 'Nome do pacote'}</label>
                <input
                  className="FormControl"
                  placeholder={(this.t('placeholder_name') as unknown as string) || 'ex.: Pacote Starter, Combo Premium'}
                  value={this.draft.name}
                  maxlength={180}
                  oninput={(e: InputEvent) => (this.draft.name = (e.target as HTMLInputElement).value)}
                />
                <small className="MpForm-hint">
                  {this.t('hint_name') || 'Nome visível na loja. O slug é gerado automaticamente a partir desse nome.'}
                </small>
              </div>
              <div className="MpForm-field">
                <label>{this.t('field_description') || 'Descrição (opcional)'}</label>
                <textarea
                  className="FormControl"
                  rows={2}
                  placeholder={
                    (this.t('placeholder_description') as unknown as string) ||
                    'Linha curta explicando o que o cliente recebe ao comprar este pacote.'
                  }
                  value={this.draft.description}
                  oninput={(e: InputEvent) => (this.draft.description = (e.target as HTMLTextAreaElement).value)}
                />
              </div>
            </div>

            <div className="MpForm-section">
              <span className="MpForm-sectionTitle">{this.t('section_products') || 'Produtos do pacote'}</span>
              <p className="MpForm-sectionHint">
                {this.t('hint_products') || 'Selecione no mínimo 2 produtos one-time. Assinaturas não podem ser combinadas em pacotes.'}
              </p>

              <div className="MpForm-row2" style={{ gridTemplateColumns: '1fr auto', alignItems: 'end' }}>
                <select
                  className="FormControl"
                  value={this.selectedProduct}
                  onchange={(e: Event) => (this.selectedProduct = Number((e.target as HTMLSelectElement).value))}
                >
                  {[
                    <option key="__static" value={0}>
                      {this.t('pick_product') || '- escolha um produto para adicionar -'}
                    </option>,
                    ...this.attrs.productOpts
                      .filter((p) => !this.draft.products.find((x) => x.product_id === p.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} - {this.formatMoney(p.price)}
                        </option>
                      )),
                  ]}
                </select>
                <Button className="Button" disabled={!this.selectedProduct} onclick={() => this.addProductToDraft()}>
                  <i className="fas fa-plus" /> {this.t('add_product') || 'Adicionar'}
                </Button>
              </div>

              {this.draft.products.length === 0 ? (
                <p className="MpForm-hint">{this.t('no_products_yet') || 'Adicione ao menos 2 produtos acima para montar o pacote.'}</p>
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
            </div>

            <div className="MpForm-section">
              <span className="MpForm-sectionTitle">{this.t('section_pricing') || 'Preço'}</span>
              <div className="MpForm-row2">
                <div className="MpForm-field">
                  <label>{this.t('field_price') || 'Preço final do pacote'}</label>
                  <div className="MpAdminForm-inputUnit">
                    <input
                      className="FormControl"
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="0.00"
                      value={this.draft.price}
                      oninput={(e: InputEvent) => (this.draft.price = Number((e.target as HTMLInputElement).value))}
                    />
                    <span>{app.data.settings?.['marketplace.currency_symbol'] || 'R$'}</span>
                  </div>
                  <small className="MpForm-hint">
                    {this.t('hint_price') ||
                      'O cliente paga este valor uma única vez. O Stripe recebe N line items com preços rateados proporcionalmente.'}
                  </small>
                </div>
                <div className="MpForm-field">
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
                          onclick={() => this.onFileSelect(null)}
                        >
                          <i className="fas fa-times" />
                        </button>
                      </div>
                    ) : (
                      <label className="MpAdminForm-uploader-drop">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/gif,image/webp"
                          onchange={(e: Event) => this.onFileSelect((e.target as HTMLInputElement).files?.[0] ?? null)}
                          style={{ display: 'none' }}
                        />
                        <i className="fas fa-cloud-upload-alt" />
                        <strong>{this.t('upload_image') || 'Selecionar imagem'}</strong>
                        <small>{this.t('upload_hint') || 'JPG, PNG, GIF, WebP - máx 2MB'}</small>
                      </label>
                    )}
                  </div>
                </div>
              </div>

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
                          ? this.t('preview_overprice') || 'Preço acima da soma - confira'
                          : '-'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="MpForm-section">
              <span className="MpForm-sectionTitle">{this.t('section_display') || 'Exibição'}</span>
              <div className="MpForm-field">
                <label>{this.t('field_sort') || 'Ordem de exibição'}</label>
                <input
                  className="FormControl"
                  type="number"
                  placeholder="0"
                  value={this.draft.sort_order}
                  oninput={(e: InputEvent) => (this.draft.sort_order = Number((e.target as HTMLInputElement).value))}
                />
                <small className="MpForm-hint">{this.t('hint_sort') || 'Menor número aparece primeiro na seção de pacotes da loja.'}</small>
              </div>
            </div>
          </div>
        </div>
        <div className="MpAdminModal-footer">
          <Button className="Button" onclick={() => this.hide()} disabled={this.saving}>
            {this.t('cancel') || 'Cancelar'}
          </Button>
          <Button className="Button Button--primary" icon="fas fa-check" loading={this.saving} onclick={() => this.save()}>
            {this.attrs.bundle ? this.t('save') || 'Salvar alterações' : this.t('create') || 'Criar pacote'}
          </Button>
        </div>
      </div>
    );
  }

  addProductToDraft() {
    if (!this.selectedProduct) return;
    if (this.draft.products.find((p) => p.product_id === this.selectedProduct)) return;
    this.draft.products.push({ product_id: this.selectedProduct, quantity: 1 });
    this.selectedProduct = 0;
    m.redraw();
  }

  onFileSelect(file: File | null) {
    if (!file) {
      this.pendingFile = null;
      this.draft.image = '';
      m.redraw();
      return;
    }
    if (!/^image\//.test(file.type)) {
      app.alerts.show({ type: 'error' }, this.t('invalid_image') || 'Selecione uma imagem (jpg, png, gif, webp)');
      return;
    }
    this.pendingFile = file;
    this.draft.image = URL.createObjectURL(file);
    m.redraw();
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

  onsubmit(e: Event) {
    e.preventDefault();
    this.save();
  }

  async save() {
    if (this.saving) return;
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
    this.saving = true;
    m.redraw();
    try {
      let bundleId: number;
      const editId = this.attrs.bundle?.id;
      if (editId) {
        await api('PATCH', `/marketplace/admin/bundles/${editId}`, this.draft);
        bundleId = editId;
      } else {
        const r = await api('POST', '/marketplace/admin/bundles', this.draft);
        bundleId = r.data?.id;
      }
      if (bundleId && this.pendingFile) {
        await this.uploadImage(bundleId, this.pendingFile);
      }
      app.alerts.show({ type: 'success' }, editId ? this.t('updated') || 'Bundle atualizado' : this.t('created') || 'Bundle criado');
      this.attrs.onSaved();
      this.hide();
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      this.saving = false;
      m.redraw();
      app.alerts.show({ type: 'error' }, this.t('err_' + err) || this.t('error') || 'Erro');
    }
  }
}
