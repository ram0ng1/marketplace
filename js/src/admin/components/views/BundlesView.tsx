import app from 'flarum/admin/app';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';
import BundleFormModal from '../BundleFormModal';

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

  openForm(bundle: Bundle | null) {
    app.modal.show(BundleFormModal as any, {
      bundle,
      productOpts: this.productOpts,
      onSaved: () => this.load(),
    });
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
                  {name ? ` - ${name}` : ''}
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
          <Button className="Button Button--primary" onclick={() => this.openForm(null)}>
            <i className="fas fa-plus" /> {this.t('new') || 'Novo pacote'}
          </Button>
        </div>

        {this.loading ? m(Skeleton, { variant: 'table', rows: 5 }) : this.bundles.length === 0 ? this.renderEmpty() : this.renderTable()}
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
                    '-'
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
                    onclick={() => this.openForm(b)}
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
          'Crie pacotes combinando 2 ou mais produtos com preço único - ótimo pra "combos" e bundles promocionais.'
        }
        cta={{
          label: (this.t('create_first') as unknown as string) || 'Criar primeiro pacote',
          icon: 'fa-plus',
          onclick: () => this.openForm(null),
        }}
      />
    );
  }
}
