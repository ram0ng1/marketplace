import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';

declare const m: any;

type ProductOpt = { id: number; name: string; type: string };

/**
 * Coleções curadas: lista + form inline (nome, descrição, ativa) + seletor de
 * produtos (dropdown com busca -> lista ordenada, sem digitar IDs). Consome o
 * CRUD admin; a ordem da lista vira a posição no pivot.
 */
export default class CollectionsView {
  rows: any[] = [];
  productOpts: ProductOpt[] = [];
  loading = true;
  saving = false;
  editing: any = null;
  pick = 0;
  search = '';

  oninit() {
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.collections.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const [c, p] = await Promise.all([api('GET', '/marketplace/admin/collections'), api('GET', '/marketplace/admin/products')]);
      this.rows = c.data ?? [];
      this.productOpts = ((p.data ?? []) as any[]).map((x: any) => ({ id: x.id, name: x.name, type: x.type }));
    } catch {
      this.rows = [];
      app.alerts.show({ type: 'error' }, this.t('load_error'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  blank() {
    return { id: 0, name: '', description: '', active: true, product_ids: [] as number[] };
  }

  edit(row: any) {
    this.pick = 0;
    this.search = '';
    this.editing = row
      ? { id: row.id, name: row.name, description: row.description ?? '', active: !!row.active, product_ids: (row.product_ids ?? []).slice() }
      : this.blank();
    m.redraw();
  }

  productName(id: number): string {
    const p = this.productOpts.find((x) => x.id === id);
    return p ? p.name : '#' + id;
  }

  addProduct() {
    const id = Number(this.pick) || 0;
    if (!id || this.editing.product_ids.includes(id)) return;
    this.editing.product_ids.push(id);
    this.pick = 0;
    this.search = '';
  }

  removeProduct(id: number) {
    this.editing.product_ids = this.editing.product_ids.filter((x: number) => x !== id);
  }

  moveProduct(idx: number, dir: number) {
    const arr = this.editing.product_ids;
    const to = idx + dir;
    if (to < 0 || to >= arr.length) return;
    [arr[idx], arr[to]] = [arr[to], arr[idx]];
  }

  async save() {
    if (!this.editing || this.editing.name.trim() === '') {
      app.alerts.show({ type: 'error' }, this.t('name_required'));
      return;
    }
    this.saving = true;
    const payload = {
      name: this.editing.name.trim(),
      description: this.editing.description,
      active: this.editing.active,
      product_ids: this.editing.product_ids,
    };
    const id = Number(this.editing.id) || 0;
    try {
      await api(id > 0 ? 'PATCH' : 'POST', '/marketplace/admin/collections' + (id > 0 ? '/' + id : ''), payload);
      app.alerts.show({ type: 'success' }, this.t('saved'));
      this.editing = null;
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('save_error'));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }

  async remove(row: any) {
    if (!confirm(this.t('delete_confirm', { name: row.name }) as unknown as string)) return;
    try {
      await api('DELETE', '/marketplace/admin/collections/' + row.id);
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('save_error'));
    }
  }

  view() {
    return (
      <div className="MpCollections">
        <div className="MarketplaceAdmin-header">
          <h2>{this.t('title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <Button className="Button Button--primary" icon="fas fa-plus" onclick={() => this.edit(null)}>
              {this.t('new')}
            </Button>
          </div>
        </div>

        {this.editing && this.renderForm()}

        {this.loading ? (
          <LoadingIndicator />
        ) : this.rows.length === 0 ? (
          <p className="helpText">{this.t('empty')}</p>
        ) : (
          <div className="MpCollections-list">
            {this.rows.map((c) => (
              <div className="MpCollections-row" key={c.id}>
                <div className="MpCollections-info">
                  <strong>{c.name}</strong>
                  {!c.active && <span className="MpCollections-inactive"> · {this.t('inactive')}</span>}
                  <small>
                    {' '}
                    · {this.t('count', { n: c.count })} · /{c.slug}
                  </small>
                </div>
                <div className="MpCollections-actions">
                  <Button className="Button Button--small" icon="fas fa-pen" onclick={() => this.edit(c)}>
                    {this.t('edit')}
                  </Button>
                  <Button className="Button Button--small Button--danger" icon="fas fa-trash" onclick={() => this.remove(c)}>
                    {this.t('delete')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  renderForm() {
    const f = this.editing;
    const chosen = new Set<number>(f.product_ids);
    const term = this.search.trim().toLowerCase();
    const available = this.productOpts.filter((p) => !chosen.has(p.id)).filter((p) => term === '' || p.name.toLowerCase().includes(term));

    return (
      <form
        className="MpCollections-form"
        onsubmit={(e: Event) => {
          e.preventDefault();
          this.save();
        }}
      >
        <div className="Form-group">
          <label>{this.t('name')}</label>
          <input className="FormControl" value={f.name} oninput={(e: Event) => (f.name = (e.target as HTMLInputElement).value)} />
        </div>
        <div className="Form-group">
          <label>{this.t('description')}</label>
          <textarea
            className="FormControl"
            rows="2"
            value={f.description}
            oninput={(e: Event) => (f.description = (e.target as HTMLTextAreaElement).value)}
          />
        </div>

        <div className="Form-group">
          <label>{this.t('products_label')}</label>
          <div className="MpCollections-picker">
            <input
              className="FormControl MpCollections-pickerSearch"
              placeholder={this.t('search_products') as unknown as string}
              value={this.search}
              oninput={(e: Event) => (this.search = (e.target as HTMLInputElement).value)}
            />
            <div className="MpCollections-pickerAdd">
              <select
                className="FormControl"
                value={this.pick}
                aria-label={this.t('select_product') as unknown as string}
                onchange={(e: Event) => (this.pick = Number((e.target as HTMLSelectElement).value))}
              >
                {[
                  <option key="__none" value="0">
                    {this.t('select_product')}
                  </option>,
                  ...available.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  )),
                ]}
              </select>
              <Button type="button" className="Button" icon="fas fa-plus" disabled={!this.pick} onclick={() => this.addProduct()}>
                {this.t('add_product')}
              </Button>
            </div>
          </div>

          {f.product_ids.length === 0 ? (
            <small className="helpText">{this.t('no_products_selected')}</small>
          ) : (
            <ol className="MpCollections-chosen">
              {f.product_ids.map((id: number, idx: number) => (
                <li className="MpCollections-chosenItem" key={id}>
                  <span className="MpCollections-chosenName">{this.productName(id)}</span>
                  <span className="MpCollections-chosenActions">
                    <Button
                      type="button"
                      className="Button Button--icon Button--small"
                      icon="fas fa-arrow-up"
                      disabled={idx === 0}
                      onclick={() => this.moveProduct(idx, -1)}
                      title={this.t('move_up') as unknown as string}
                    />
                    <Button
                      type="button"
                      className="Button Button--icon Button--small"
                      icon="fas fa-arrow-down"
                      disabled={idx === f.product_ids.length - 1}
                      onclick={() => this.moveProduct(idx, 1)}
                      title={this.t('move_down') as unknown as string}
                    />
                    <Button
                      type="button"
                      className="Button Button--icon Button--small Button--danger"
                      icon="fas fa-times"
                      onclick={() => this.removeProduct(id)}
                      title={this.t('remove_product') as unknown as string}
                    />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="Form-group">
          <label className="MarketplaceToggle">
            <input type="checkbox" checked={f.active} onchange={(e: Event) => (f.active = (e.target as HTMLInputElement).checked)} />
            <span className="MarketplaceToggle-track" />
            <span className="MarketplaceToggle-label">{this.t('active')}</span>
          </label>
        </div>
        <div className="MpCollections-formActions">
          <Button type="submit" className="Button Button--primary" loading={this.saving}>
            {this.t('save')}
          </Button>
          <Button type="button" className="Button" onclick={() => (this.editing = null)}>
            {this.t('cancel')}
          </Button>
        </div>
      </form>
    );
  }
}
