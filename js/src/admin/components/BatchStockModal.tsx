import app from 'flarum/admin/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';

declare const m: any;

interface BatchStockAttrs extends IInternalModalAttrs {
  onSaved?: () => void;
}

/**
 * Gestão de estoque em lote: lista os produtos físicos com um input de estoque
 * cada e salva tudo numa chamada (PATCH /admin/products/batch-stock).
 */
export default class BatchStockModal extends Modal<BatchStockAttrs> {
  rows: any[] = [];
  stocks: Record<number, number> = {};
  loading = true;
  saving = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    api('GET', '/marketplace/admin/products?type=physical&limit=500')
      .then((r) => {
        this.rows = r.data ?? [];
        this.rows.forEach((p) => (this.stocks[p.id] = Number(p.stock ?? 0)));
        this.loading = false;
        m.redraw();
      })
      .catch(() => {
        this.loading = false;
        m.redraw();
      });
  }

  className() {
    return 'Modal--large MpAdminModal MpAdminModal--lg BatchStockModal';
  }

  title() {
    return this.t('title');
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.batch_stock.' + k, vars);
  }

  content() {
    return (
      <div className="Modal-body">
        {this.loading ? (
          <LoadingIndicator />
        ) : this.rows.length === 0 ? (
          <p className="helpText">{this.t('empty')}</p>
        ) : (
          <>
            <div className="BatchStock-list">
              {this.rows.map((p) => (
                <div className="BatchStock-row" key={p.id}>
                  <span className="BatchStock-name">{p.name}</span>
                  <input
                    className="FormControl BatchStock-input"
                    type="number"
                    min="0"
                    aria-label={p.name}
                    value={this.stocks[p.id]}
                    oninput={(e: Event) => (this.stocks[p.id] = Math.max(0, Number((e.target as HTMLInputElement).value)))}
                  />
                </div>
              ))}
            </div>
            <Button type="button" className="Button Button--primary" loading={this.saving} onclick={(e: Event) => this.onsubmit(e)}>
              {this.t('save')}
            </Button>
          </>
        )}
      </div>
    );
  }

  onsubmit(e: Event) {
    e.preventDefault();
    this.saving = true;
    const items = this.rows.map((p) => ({ id: p.id, stock: this.stocks[p.id] ?? 0 }));
    api('PATCH', '/marketplace/admin/products/batch-stock', { items })
      .then((r) => {
        app.alerts.show({ type: 'success' }, this.t('saved', { n: r.data?.updated ?? 0 }));
        this.hide();
        this.attrs.onSaved?.();
      })
      .catch(() => {
        this.saving = false;
        app.alerts.show({ type: 'error' }, this.t('save_error'));
        m.redraw();
      });
  }
}
