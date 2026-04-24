import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';
import ProductFormModal from '../ProductFormModal';
import ProductFilesView from './ProductFilesView';

export default class ProductsView {
  products: any[] = [];
  categories: any[] = [];
  loading = true;
  search = '';
  viewingFilesOf: number | null = null;

  oninit() {
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    const [p, c] = await Promise.all([
      api('GET', '/marketplace/admin/products' + (this.search ? '?search=' + encodeURIComponent(this.search) : '')),
      api('GET', '/marketplace/admin/categories'),
    ]);
    this.products = p.data ?? [];
    this.categories = c.data ?? [];
    this.loading = false;
    m.redraw();
  }

  openForm(product: any | null) {
    app.modal.show(ProductFormModal, {
      product,
      categories: this.categories,
      onSaved: () => this.load(),
    });
  }

  async deactivate(id: number) {
    if (!confirm(app.translator.trans('ramon-marketplace.admin.products.confirm_delete') as string)) return;
    await api('DELETE', `/marketplace/admin/products/${id}`);
    this.load();
  }

  view() {
    if (this.viewingFilesOf !== null) {
      return (
        <ProductFilesView
          productId={this.viewingFilesOf}
          onBack={() => { this.viewingFilesOf = null; this.load(); }}
        />
      );
    }

    return (
      <>
        <div className="MarketplaceAdmin-header">
          <h2>{app.translator.trans('ramon-marketplace.admin.products.title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <input
              className="FormControl"
              placeholder={app.translator.trans('ramon-marketplace.admin.products.search') as string}
              value={this.search}
              oninput={(e: InputEvent) => (this.search = (e.target as HTMLInputElement).value)}
              onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && this.load()}
            />
            <Button className="Button Button--primary" icon="fas fa-plus" onclick={() => this.openForm(null)}>
              {app.translator.trans('ramon-marketplace.admin.products.new')}
            </Button>
          </div>
        </div>
        {this.loading ? (
          <LoadingIndicator />
        ) : this.products.length === 0 ? (
          <p><em>—</em></p>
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
                  <td>{p.name}</td>
                  <td>{p.category_name}</td>
                  <td>{formatMoney(p.price)}</td>
                  <td>{p.type === 'digital' ? '∞' : p.stock}</td>
                  <td>{p.type}</td>
                  <td>{p.active ? '✓' : '—'}</td>
                  <td>
                    {p.type === 'digital' && (
                      <Button
                        className="Button Button--icon"
                        icon="fas fa-folder-open"
                        title={app.translator.trans('ramon-marketplace.admin.products.manage_files') as string}
                        onclick={() => { this.viewingFilesOf = p.id; }}
                      />
                    )}
                    <Button className="Button Button--icon" icon="fas fa-edit" onclick={() => this.openForm(p)} />
                    <Button className="Button Button--icon" icon="fas fa-trash" onclick={() => this.deactivate(p.id)} />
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
