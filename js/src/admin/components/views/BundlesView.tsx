import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';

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
};

type ProductOpt = { id: number; name: string; price: number; type: string };

export default class BundlesView {
  bundles: Bundle[] = [];
  productOpts: ProductOpt[] = [];
  loading = true;
  creating = false;
  draft = {
    name: '',
    description: '',
    image: '',
    price: 0,
    sort_order: 0,
    active: true,
    products: [] as Array<{ product_id: number; quantity: number }>,
  };
  selectedProduct = 0;

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.bundles.' + k, vars);
  }

  oninit() { this.load(); }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const [b, p] = await Promise.all([
        api('GET', '/marketplace/admin/bundles'),
        api('GET', '/marketplace/admin/products'),
      ]);
      this.bundles = b.data ?? [];
      this.productOpts = ((p.data ?? []) as any[])
        .filter((x: any) => !x.billing_cycle || x.billing_cycle === 'one_time')
        .map((x: any) => ({ id: x.id, name: x.name, price: x.price, type: x.type }));
    } catch {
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

  async create() {
    if (this.creating) return;
    if (!this.draft.name.trim()) {
      app.alerts.show({ type: 'error' }, this.t('invalid_name') || 'Nome obrigatório');
      return;
    }
    if (this.draft.products.length < 2) {
      app.alerts.show({ type: 'error' }, this.t('min_two_products') || 'Bundle precisa de pelo menos 2 produtos');
      return;
    }
    this.creating = true;
    try {
      await api('POST', '/marketplace/admin/bundles', this.draft);
      app.alerts.show({ type: 'success' }, this.t('created') || 'Bundle criado');
      this.draft = { name: '', description: '', image: '', price: 0, sort_order: 0, active: true, products: [] };
      await this.load();
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      app.alerts.show({ type: 'error' }, this.t('err_' + err) || this.t('error') || 'Erro');
    } finally {
      this.creating = false;
      m.redraw();
    }
  }

  async toggleActive(b: Bundle) {
    try {
      await api('PATCH', `/marketplace/admin/bundles/${b.id}`, { active: !b.active });
      b.active = !b.active;
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error') || 'Erro');
    }
  }

  async remove(b: Bundle) {
    if (!window.confirm(this.t('confirm_delete') || 'Deletar bundle?')) return;
    try {
      await api('DELETE', `/marketplace/admin/bundles/${b.id}`);
      this.bundles = this.bundles.filter((x) => x.id !== b.id);
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error') || 'Erro');
    }
  }

  formatMoney(v: number): string {
    const symbol = app.data.settings?.['marketplace.currency_symbol'] || 'R$';
    return `${symbol} ${Number(v).toFixed(2)}`;
  }

  view() {
    const productMap = new Map(this.productOpts.map((p) => [p.id, p]));
    const draftListSum = this.draft.products.reduce((s, it) => {
      const p = productMap.get(it.product_id);
      return s + (p?.price ?? 0) * it.quantity;
    }, 0);
    const draftDiscount = draftListSum - this.draft.price;
    const draftDiscountPct = draftListSum > 0
      ? Math.round((draftDiscount / draftListSum) * 100)
      : 0;

    return (
      <>
        <h2>{this.t('title') || 'Bundles'}</h2>
        <p className="MarketplaceAdmin-help">
          {this.t('help') || 'Combine 2 ou mais produtos one-time em um pacote vendido por preço único.'}
        </p>

        <div className="MarketplaceAdmin-couponForm">
          <div className="MarketplaceAdmin-couponForm-row">
            <input
              className="FormControl"
              placeholder={this.t('name') as string || 'Nome do bundle'}
              value={this.draft.name}
              oninput={(e: InputEvent) => { this.draft.name = (e.target as HTMLInputElement).value; }}
            />
            <input
              className="FormControl"
              type="number"
              min="0"
              step="0.01"
              placeholder={this.t('price') as string || 'Preço final'}
              value={this.draft.price}
              oninput={(e: InputEvent) => { this.draft.price = Number((e.target as HTMLInputElement).value); }}
            />
            <input
              className="FormControl"
              placeholder={this.t('image') as string || 'URL/path da imagem (opcional)'}
              value={this.draft.image}
              oninput={(e: InputEvent) => { this.draft.image = (e.target as HTMLInputElement).value; }}
            />
            <input
              className="FormControl"
              type="number"
              placeholder={this.t('sort_order') as string || 'Ordem'}
              value={this.draft.sort_order}
              oninput={(e: InputEvent) => { this.draft.sort_order = Number((e.target as HTMLInputElement).value); }}
            />
          </div>
          <div className="MarketplaceAdmin-couponForm-row">
            <textarea
              className="FormControl"
              rows="2"
              placeholder={this.t('description') as string || 'Descrição curta (opcional)'}
              value={this.draft.description}
              oninput={(e: InputEvent) => { this.draft.description = (e.target as HTMLTextAreaElement).value; }}
              style="grid-column: 1 / -1;"
            />
          </div>

          {/* Picker de produtos no bundle */}
          <div className="MarketplaceAdmin-couponForm-row">
            <select
              className="FormControl"
              value={this.selectedProduct}
              onchange={(e: Event) => { this.selectedProduct = Number((e.target as HTMLSelectElement).value); }}
              style="grid-column: 1 / 3;"
            >
              <option value={0}>{this.t('pick_product') || '— escolha um produto —'}</option>
              {this.productOpts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({this.formatMoney(p.price)})
                </option>
              ))}
            </select>
            <Button
              className="Button"
              disabled={!this.selectedProduct}
              onclick={() => { this.addProductToDraft(); m.redraw(); }}
              style="grid-column: 3 / 4;"
            >
              <i className="fas fa-plus" /> {this.t('add_product') || 'Adicionar'}
            </Button>
            <Button
              className="Button Button--primary"
              loading={this.creating}
              onclick={() => this.create()}
              style="grid-column: 4 / 5;"
            >
              <i className="fas fa-check" /> {this.t('create') || 'Criar bundle'}
            </Button>
          </div>

          {this.draft.products.length > 0 && (
            <div className="MarketplaceAdmin-bundleDraft">
              <ul>
                {this.draft.products.map((bp) => {
                  const p = productMap.get(bp.product_id);
                  return (
                    <li key={bp.product_id}>
                      <span>{p?.name ?? '—'}</span>
                      <input
                        type="number"
                        min="1"
                        value={bp.quantity}
                        onchange={(e: Event) => { bp.quantity = Math.max(1, Number((e.target as HTMLInputElement).value)); }}
                        className="FormControl MarketplaceAdmin-bundleQty"
                      />
                      <small>{this.formatMoney((p?.price ?? 0) * bp.quantity)}</small>
                      <button
                        type="button"
                        className="Button Button--link"
                        onclick={() => { this.draft.products = this.draft.products.filter((x) => x.product_id !== bp.product_id); m.redraw(); }}
                      >
                        <i className="fas fa-times" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="MarketplaceAdmin-bundleSummary">
                <span>{this.t('list_sum') || 'Soma de lista'}: <strong>{this.formatMoney(draftListSum)}</strong></span>
                <span>{this.t('bundle_price') || 'Preço bundle'}: <strong>{this.formatMoney(this.draft.price)}</strong></span>
                <span className={draftDiscount > 0 ? 'is-saving' : ''}>
                  {this.t('savings') || 'Economia'}: <strong>{this.formatMoney(Math.max(0, draftDiscount))} ({draftDiscountPct}%)</strong>
                </span>
              </div>
            </div>
          )}
        </div>

        {this.loading ? (
          <LoadingIndicator />
        ) : this.bundles.length === 0 ? (
          <div className="MarketplaceAdmin-empty">
            <p>{this.t('empty') || 'Nenhum bundle cadastrado.'}</p>
          </div>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('col_name') || 'Nome'}</th>
                <th>{this.t('col_products') || 'Produtos'}</th>
                <th>{this.t('col_list') || 'Lista'}</th>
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
                  <tr key={b.id}>
                    <td>
                      <strong>{b.name}</strong>
                      <div><code>{b.slug}</code></div>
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
                    <td><strong>{this.formatMoney(b.price)}</strong></td>
                    <td>
                      {savings > 0 ? (
                        <span className="MarketplaceAdmin-chip MarketplaceAdmin-chip--ok">
                          {this.formatMoney(savings)} · {pct}%
                        </span>
                      ) : '—'}
                    </td>
                    <td>
                      <label className="MarketplaceAdmin-switch">
                        <input
                          type="checkbox"
                          checked={b.active}
                          onchange={() => this.toggleActive(b)}
                        />
                        <span />
                      </label>
                    </td>
                    <td>
                      <button type="button" className="Button Button--link" onclick={() => this.remove(b)}>
                        <i className="fas fa-trash" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </>
    );
  }
}
