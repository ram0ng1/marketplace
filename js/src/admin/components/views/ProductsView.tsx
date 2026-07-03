import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import ConfirmModal from '../../../common/components/ConfirmModal';
import { formatMoney } from '../../../common/utils/currency';
import ProductFormModal from '../ProductFormModal';
import ProductInvitesModal from '../ProductInvitesModal';
import BatchStockModal from '../BatchStockModal';
import ProductFilesView from './ProductFilesView';
import PoolView from './PoolView';
import CategoriesView from './CategoriesView';

interface Attrs {
  page: any;
}

export default class ProductsView {
  attrs!: Attrs;
  products: any[] = [];
  categories: any[] = [];
  loading = true;
  error: string | null = null;
  search = '';
  viewingFilesOf: number | null = null;
  // Sub-tabs dentro de "Produtos": agrupa Produtos + Pool + Categorias
  // (todos são metadados/extensões de produto — natural ficar junto).
  subTab: 'products' | 'pool' | 'categories' = 'products';
  private searchTimer: any = null;

  oninit(vnode: any) {
    this.attrs = vnode.attrs;
    // Aceita 3 caminhos de URL:
    //   - ?tab=products&sub=pool|categories (forma canônica)
    //   - ?tab=pool                          (forma legada — bookmarks antigos)
    //   - ?tab=categories                    (idem)
    const sub = m.route.param('sub');
    const tab = m.route.param('tab');
    if (sub === 'pool' || tab === 'pool') this.subTab = 'pool';
    else if (sub === 'categories' || tab === 'categories') this.subTab = 'categories';
    // Persistência da subtela "Arquivos e versões" na URL (?files=ID): ao
    // recarregar a página o admin continua no produto correto em vez de voltar
    // para a lista.
    const files = m.route.param('files');
    if (files) this.viewingFilesOf = Number(files);
    if (this.subTab === 'products') this.load();
  }

  openFiles(id: number) {
    this.viewingFilesOf = id;
    const base = app.route('extension', { id: 'ramon-marketplace' });
    m.route.set(base + '?tab=products&files=' + id, null, { replace: true });
  }

  closeFiles() {
    this.viewingFilesOf = null;
    const base = app.route('extension', { id: 'ramon-marketplace' });
    m.route.set(base + '?tab=products', null, { replace: true });
    this.load();
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      const [p, c] = await Promise.all([
        api('GET', '/marketplace/admin/products' + (this.search ? '?search=' + encodeURIComponent(this.search) : '')),
        api('GET', '/marketplace/admin/categories'),
      ]);
      this.products = p.data ?? [];
      this.categories = c.data ?? [];
    } catch (e: any) {
      this.products = [];
      this.categories = [];
      this.error = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /**
   * Lixeira do produto: abre um diálogo com as DUAS saídas no mesmo lugar —
   * "Desativar" (some da loja, mantém tudo; só quando ainda está ativo) e
   * "Excluir de vez" (apaga a row + plano por cascade + arquiva o Stripe).
   */
  removeProduct(id: number) {
    const p = this.products.find((x) => x.id === id);
    app.modal.show(ConfirmModal as any, {
      title: (app.translator.trans('ramon-marketplace.admin.products.confirm_delete_title') as unknown as string) || 'Excluir produto',
      message: app.translator.trans('ramon-marketplace.admin.products.confirm_delete') as unknown as string,
      danger: true,
      confirmLabel: (app.translator.trans('ramon-marketplace.admin.products.confirm_delete_action') as unknown as string) || 'Excluir',
      secondaryLabel: p?.active
        ? (app.translator.trans('ramon-marketplace.admin.products.deactivate_action') as unknown as string) || 'Desativar'
        : undefined,
      onSecondary: p?.active ? () => this.deactivateProduct(id) : undefined,
      onConfirm: () => this.doHardDelete(id),
    });
  }

  async deactivateProduct(id: number) {
    try {
      await api('PATCH', `/marketplace/admin/products/${id}`, { active: false });
      app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.admin.products.deactivated'));
      this.load();
    } catch {
      app.alerts.show({ type: 'error' }, app.translator.trans('ramon-marketplace.admin.products.toggle_error'));
    }
  }

  async doHardDelete(id: number) {
    try {
      // ?hard=1 = exclusão de verdade (apaga a row + plano vinculado por cascade
      // + arquiva o Stripe). O backend cai para apenas arquivar quando há
      // vendas/assinantes (FK RESTRICT) e devolve hard_deleted=false.
      const r = await api('DELETE', `/marketplace/admin/products/${id}?hard=1`);
      if (r?.data?.hard_deleted === false) {
        app.alerts.show(
          { type: 'warning' },
          app.translator.trans('ramon-marketplace.admin.products.archived_instead', {
            fallback: 'Produto tem vendas ou assinantes: foi desativado em vez de excluído (histórico preservado).',
          })
        );
      } else {
        app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.admin.products.deleted', { fallback: 'Produto excluído.' }));
      }
      this.load();
    } catch (e: any) {
      const code = e?.response?.error || 'delete_failed';
      app.alerts.show(
        { type: 'error' },
        app.translator.trans('ramon-marketplace.admin.products.err_' + code, {
          fallback: app.translator.trans('ramon-marketplace.admin.products.delete_error', { fallback: 'Falha ao remover produto.' }),
        })
      );
    }
  }

  openForm(product: any | null) {
    app.modal.show(ProductFormModal as any, {
      product,
      categories: this.categories,
      onSaved: () => this.load(),
    });
  }

  async toggleActive(p: any) {
    try {
      await api('PATCH', `/marketplace/admin/products/${p.id}`, { active: !p.active });
      p.active = !p.active;
      app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.admin.products.' + (p.active ? 'activated' : 'deactivated')));
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, app.translator.trans('ramon-marketplace.admin.products.toggle_error'));
    }
  }

  /**
   * Coluna "Preço": empilha mensal e anual quando o produto tem ciclo dual
   * (price_yearly preenchido). Caso contrário mostra um valor único com
   * sufixo do ciclo (/mês /ano /Grátis).
   */
  renderPriceCell(p: any) {
    const isFree = !!p.is_open_source;
    if (isFree)
      return <span className="MarketplaceAdmin-priceCell">{app.translator.trans('ramon-marketplace.admin.products.free') || 'Grátis'}</span>;

    // Dual: mensal + anual em duas linhas, label discreto
    if (
      p.price_yearly !== null &&
      p.price_yearly !== undefined &&
      Number(p.price_yearly) > 0 &&
      (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly')
    ) {
      return (
        <div className="MarketplaceAdmin-priceCell MarketplaceAdmin-priceCell--dual">
          <div>
            <strong>{formatMoney(p.price)}</strong> <small>{app.translator.trans('ramon-marketplace.admin.products.per_month')}</small>
          </div>
          <div>
            <strong>{formatMoney(p.price_yearly)}</strong> <small>{app.translator.trans('ramon-marketplace.admin.products.per_year')}</small>
          </div>
        </div>
      );
    }

    // Recorrente sem dual: valor + sufixo do ciclo
    if (p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly') {
      return (
        <span className="MarketplaceAdmin-priceCell">
          <strong>{formatMoney(p.price)}</strong> <small>/{p.billing_cycle === 'yearly' ? 'ano' : 'mês'}</small>
        </span>
      );
    }

    // One-time / físico
    return <span className="MarketplaceAdmin-priceCell">{formatMoney(p.price)}</span>;
  }

  /**
   * Coluna "Estoque": físico mostra número, digital regular mostra ∞,
   * pool unique_per_buyer mostra "disponível / total" com cor de alerta
   * quando o pool está crítico (< 10% restante).
   */
  renderStockCell(p: any) {
    if (p.type === 'physical') return <span>{p.stock}</span>;
    if (p.unique_per_buyer && p.pool_total !== null && p.pool_total !== undefined) {
      const total = Number(p.pool_total) || 0;
      const avail = Number(p.pool_available) || 0;
      const ratio = total > 0 ? avail / total : 0;
      const critical = total > 0 && ratio < 0.1;
      const empty = total === 0;
      return (
        <span
          className="MarketplaceAdmin-poolStockCell"
          style={{
            color: empty ? 'var(--mp-danger)' : critical ? 'var(--mp-warning)' : 'var(--mp-text)',
            fontWeight: empty || critical ? 700 : 600,
          }}
        >
          <strong>{avail}</strong>
          <small style={{ color: 'var(--mp-muted)', marginLeft: 4 }}>/ {total}</small>
        </span>
      );
    }
    return <span style={{ color: 'var(--mp-muted)' }}>∞</span>;
  }

  switchSubTab(sub: 'products' | 'pool' | 'categories') {
    if (this.subTab === sub) return;
    this.subTab = sub;
    const base = app.route('extension', { id: 'ramon-marketplace' });
    const url = base + '?tab=products' + (sub !== 'products' ? '&sub=' + sub : '');
    m.route.set(url, null, { replace: true });
    if (sub === 'products') this.load();
    m.redraw();
  }

  renderSubNav() {
    const t = (k: string) => app.translator.trans('ramon-marketplace.admin.products.' + k);
    return (
      <div className="MpSubNav">
        <button type="button" class={'MpSubNav-tab ' + (this.subTab === 'products' ? 'is-active' : '')} onclick={() => this.switchSubTab('products')}>
          <i class="fas fa-box" /> {t('subnav_products') || 'Produtos'}
        </button>
        <button type="button" class={'MpSubNav-tab ' + (this.subTab === 'pool' ? 'is-active' : '')} onclick={() => this.switchSubTab('pool')}>
          <i class="fas fa-ticket-alt" /> {t('subnav_pool') || 'Pool'}
        </button>
        <button
          type="button"
          class={'MpSubNav-tab ' + (this.subTab === 'categories' ? 'is-active' : '')}
          onclick={() => this.switchSubTab('categories')}
        >
          <i class="fas fa-tags" /> {t('subnav_categories') || 'Categorias'}
        </button>
      </div>
    );
  }

  view() {
    if (this.viewingFilesOf !== null) {
      return (
        <ProductFilesView
          productId={this.viewingFilesOf}
          onBack={() => {
            this.closeFiles();
          }}
        />
      );
    }

    if (this.subTab === 'pool') {
      return (
        <>
          {this.renderSubNav()}
          <PoolView page={this.attrs.page} />
        </>
      );
    }
    if (this.subTab === 'categories') {
      return (
        <>
          {this.renderSubNav()}
          <CategoriesView page={this.attrs.page} />
        </>
      );
    }

    return (
      <>
        {this.renderSubNav()}
        <div className="MarketplaceAdmin-header">
          <h2>{app.translator.trans('ramon-marketplace.admin.products.title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <input
              className="FormControl"
              placeholder={app.translator.trans('ramon-marketplace.admin.products.search') as unknown as string}
              value={this.search}
              oninput={(e: InputEvent) => {
                this.search = (e.target as HTMLInputElement).value;
                clearTimeout(this.searchTimer);
                this.searchTimer = setTimeout(() => this.load(), 250);
              }}
              onkeydown={(e: KeyboardEvent) => {
                if (e.key === 'Enter') {
                  clearTimeout(this.searchTimer);
                  this.load();
                }
              }}
            />
            <Button
              className="Button"
              icon="fas fa-boxes-stacked"
              onclick={() => app.modal.show(BatchStockModal as any, { onSaved: () => this.load() })}
            >
              {app.translator.trans('ramon-marketplace.admin.products.batch_stock_btn')}
            </Button>
            <Button className="Button Button--primary" icon="fas fa-plus" onclick={() => this.openForm(null)}>
              {app.translator.trans('ramon-marketplace.admin.products.new')}
            </Button>
          </div>
        </div>
        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.error ? (
          <EmptyState
            icon="fa-exclamation-triangle"
            title={(app.translator.trans('ramon-marketplace.admin.products.load_error') as unknown as string) || 'Falha ao carregar produtos.'}
            cta={{
              label: (app.translator.trans('ramon-marketplace.admin.products.retry') as unknown as string) || 'Tentar novamente',
              icon: 'fa-sync-alt',
              onclick: () => this.load(),
            }}
          />
        ) : this.products.length === 0 ? (
          <EmptyState
            icon="fa-box-open"
            title={(app.translator.trans('ramon-marketplace.admin.products.empty_title') as unknown as string) || 'Nenhum produto cadastrado'}
            description={
              (app.translator.trans('ramon-marketplace.admin.products.empty_hint') as unknown as string) ||
              'Cadastre o primeiro produto para começar a vender. Você pode cadastrar produtos físicos, digitais ou serviços.'
            }
            cta={{
              label: (app.translator.trans('ramon-marketplace.admin.products.new') as unknown as string) || 'Novo produto',
              icon: 'fa-plus',
              onclick: () => this.openForm(null),
            }}
          />
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{app.translator.trans('ramon-marketplace.admin.products.name')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.products.category')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.products.price')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.products.stock')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.products.type')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.products.active')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.products.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>
                    <div>{p.name}</div>
                    {p.seller_name && (
                      <span
                        className="MarketplaceBadge MarketplaceBadge--seller"
                        style={{ marginTop: 4 }}
                        title={(app.translator.trans('ramon-marketplace.admin.products.seller_owned') as unknown as string) || 'Produto de vendedor'}
                      >
                        <i className="fas fa-store" /> {p.seller_name}
                      </span>
                    )}
                  </td>
                  <td>{p.category_name}</td>
                  <td>{this.renderPriceCell(p)}</td>
                  <td>{this.renderStockCell(p)}</td>
                  <td>
                    <span className={'MarketplaceAdmin-typeTag MarketplaceAdmin-typeTag--' + p.type}>
                      <i
                        className={p.type === 'digital' ? 'fas fa-cloud-download-alt' : p.type === 'service' ? 'fas fa-concierge-bell' : 'fas fa-box'}
                      />
                      {app.translator.trans('ramon-marketplace.admin.types.' + p.type)}
                    </span>
                    {p.unique_per_buyer && (
                      <span
                        className="MarketplaceBadge MarketplaceBadge--pool"
                        style={{ marginLeft: 6 }}
                        title={
                          (app.translator.trans('ramon-marketplace.admin.products.pool_hint') as unknown as string) ||
                          'Cada compra entrega 1 arquivo único do pool'
                        }
                      >
                        <i className="fas fa-ticket-alt" />
                        {app.translator.trans('ramon-marketplace.admin.products.pool_badge') || 'Pool'}
                      </span>
                    )}
                    {p.visibility === 'private' && (
                      <span
                        className="MarketplaceBadge MarketplaceBadge--private"
                        style={{ marginLeft: 6 }}
                        title={
                          (app.translator.trans('ramon-marketplace.admin.products.private_hint') as unknown as string) ||
                          'Acesso por convite ou grant direto'
                        }
                      >
                        <i className="fas fa-lock" />
                        {app.translator.trans('ramon-marketplace.admin.products.private_badge') || 'Privada'}
                      </span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className={'MarketplaceAdmin-activeToggle MarketplaceAdmin-activeToggle--' + (p.active ? 'on' : 'off')}
                      title={
                        app.translator.trans('ramon-marketplace.admin.products.' + (p.active ? 'click_to_deactivate' : 'click_to_activate')) as string
                      }
                      onclick={() => this.toggleActive(p)}
                    >
                      <span className="dot" />
                      {p.active
                        ? app.translator.trans('ramon-marketplace.admin.products.active_yes')
                        : app.translator.trans('ramon-marketplace.admin.products.active_no')}
                    </button>
                  </td>
                  <td>
                    {p.type === 'digital' && p.package_name && !p.unique_per_buyer && (
                      <Button
                        className="Button Button--icon"
                        icon="fas fa-folder-open"
                        title={app.translator.trans('ramon-marketplace.admin.products.manage_files') as unknown as string}
                        onclick={() => {
                          this.openFiles(p.id);
                        }}
                      />
                    )}
                    {p.type === 'digital' && p.unique_per_buyer && (
                      <Button
                        className="Button Button--icon"
                        icon="fas fa-ticket-alt"
                        title={(app.translator.trans('ramon-marketplace.admin.products.manage_pool') as unknown as string) || 'Gerenciar pool'}
                        onclick={() => {
                          m.route.set(app.route('extension', { id: 'ramon-marketplace' }) + '?tab=pool');
                        }}
                      />
                    )}
                    {p.visibility === 'private' && (
                      <Button
                        className="Button Button--icon"
                        icon="fas fa-user-plus"
                        title={(app.translator.trans('ramon-marketplace.admin.products.manage_invites') as unknown as string) || 'Convites e acessos'}
                        onclick={() => app.modal.show(ProductInvitesModal as any, { product: p })}
                      />
                    )}
                    <Button className="Button Button--icon" icon="fas fa-edit" onclick={() => this.openForm(p)} />
                    <Button
                      className="Button Button--icon"
                      icon="fas fa-trash"
                      title={app.translator.trans('ramon-marketplace.admin.products.delete') as unknown as string}
                      onclick={() => this.removeProduct(p.id)}
                    />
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
