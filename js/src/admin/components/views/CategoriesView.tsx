import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';

export default class CategoriesView {
  categories: any[] = [];
  loading = true;
  draft = { name: '', type: 'physical', parent_id: 0, sort_order: 0 };

  oninit() {
    this.load();
  }

  async load() {
    this.loading = true;
    try {
      const r = await api('GET', '/marketplace/admin/categories');
      this.categories = r.data ?? [];
    } catch (e) {
      console.warn('[marketplace admin] categories load failed:', e);
      this.categories = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async create() {
    if (!this.draft.name) return;
    try {
      await api('POST', '/marketplace/admin/categories', this.draft);
      this.draft = { name: '', type: 'physical', parent_id: 0, sort_order: 0 };
      this.load();
    } catch (e: any) {
      const code = e?.response?.error || 'create_failed';
      app.alerts.show(
        { type: 'error' },
        app.translator.trans('ramon-marketplace.admin.categories.err_' + code, { fallback: 'Falha ao criar categoria.' })
      );
    }
  }

  async update(c: any) {
    try {
      await api('PATCH', `/marketplace/admin/categories/${c.id}`, c);
      app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.admin.categories.saved'));
    } catch (e: any) {
      // Antes mostrava "saved" mesmo em falha — agora informa o erro real.
      const code = e?.response?.error || 'update_failed';
      app.alerts.show(
        { type: 'error' },
        app.translator.trans('ramon-marketplace.admin.categories.err_' + code, { fallback: 'Falha ao salvar categoria.' })
      );
    }
  }

  async remove(id: number) {
    if (!confirm(app.translator.trans('ramon-marketplace.admin.categories.confirm_delete') as unknown as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/categories/${id}`);
      this.load();
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, app.translator.trans('ramon-marketplace.admin.categories.has_products'));
    }
  }

  view() {
    return (
      <>
        <h2>{app.translator.trans('ramon-marketplace.admin.categories.title')}</h2>

        <div className="MarketplaceAdmin-newCategory">
          <input
            className="FormControl"
            placeholder={app.translator.trans('ramon-marketplace.admin.categories.name') as unknown as string}
            value={this.draft.name}
            oninput={(e: InputEvent) => (this.draft.name = (e.target as HTMLInputElement).value)}
          />
          <select className="FormControl" value={this.draft.type} onchange={(e: Event) => (this.draft.type = (e.target as HTMLSelectElement).value)}>
            <option value="physical">{app.translator.trans('ramon-marketplace.admin.categories.type_physical')}</option>
            <option value="digital">{app.translator.trans('ramon-marketplace.admin.categories.type_digital')}</option>
          </select>
          <Button className="Button Button--primary" icon="fas fa-plus" onclick={() => this.create()}>
            {app.translator.trans('ramon-marketplace.admin.categories.add')}
          </Button>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{app.translator.trans('ramon-marketplace.admin.categories.name')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.categories.type')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.categories.products')}</th>
                <th>{app.translator.trans('ramon-marketplace.admin.categories.order')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.categories.map((c) => (
                <tr key={c.id}>
                  <td>{c.id}</td>
                  <td>
                    <input className="FormControl" value={c.name} oninput={(e: InputEvent) => (c.name = (e.target as HTMLInputElement).value)} />
                  </td>
                  <td>
                    <select className="FormControl" value={c.type} onchange={(e: Event) => (c.type = (e.target as HTMLSelectElement).value)}>
                      <option value="physical">{app.translator.trans('ramon-marketplace.admin.categories.type_physical')}</option>
                      <option value="digital">{app.translator.trans('ramon-marketplace.admin.categories.type_digital')}</option>
                    </select>
                  </td>
                  <td>{c.products_count}</td>
                  <td>
                    <input
                      className="FormControl"
                      type="number"
                      value={c.sort_order}
                      oninput={(e: InputEvent) => (c.sort_order = Number((e.target as HTMLInputElement).value))}
                    />
                  </td>
                  <td>
                    <Button className="Button Button--icon" icon="fas fa-save" onclick={() => this.update(c)} />
                    <Button className="Button Button--icon" icon="fas fa-trash" onclick={() => this.remove(c.id)} />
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
