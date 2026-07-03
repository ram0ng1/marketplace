import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';

declare const m: any;

/**
 * Coleções curadas: lista + form inline (nome, descrição, ativa, ids dos
 * produtos separados por vírgula) + excluir. Consome o CRUD admin.
 */
export default class CollectionsView {
  rows: any[] = [];
  loading = true;
  saving = false;
  editing: any = null;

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
      const r = await api('GET', '/marketplace/admin/collections');
      this.rows = r.data ?? [];
    } catch {
      this.rows = [];
      app.alerts.show({ type: 'error' }, this.t('load_error'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  blank() {
    return { id: 0, name: '', description: '', active: true, product_ids_text: '' };
  }

  edit(row: any) {
    this.editing = row
      ? { id: row.id, name: row.name, description: row.description ?? '', active: !!row.active, product_ids_text: (row.product_ids ?? []).join(', ') }
      : this.blank();
    m.redraw();
  }

  async save() {
    if (!this.editing || this.editing.name.trim() === '') {
      app.alerts.show({ type: 'error' }, this.t('name_required'));
      return;
    }
    this.saving = true;
    const productIds = String(this.editing.product_ids_text || '')
      .split(',')
      .map((s: string) => parseInt(s.trim(), 10))
      .filter((n: number) => Number.isFinite(n) && n > 0);
    const payload = { name: this.editing.name.trim(), description: this.editing.description, active: this.editing.active, product_ids: productIds };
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
          <label>{this.t('product_ids')}</label>
          <input
            className="FormControl"
            value={f.product_ids_text}
            placeholder="88, 89, 90"
            oninput={(e: Event) => (f.product_ids_text = (e.target as HTMLInputElement).value)}
          />
          <small className="helpText">{this.t('product_ids_hint')}</small>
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
