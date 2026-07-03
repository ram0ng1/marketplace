import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';

declare const m: any;

const STATUSES = ['pending', 'reviewing', 'resolved', 'dismissed', 'all'];

/**
 * Fila de moderação de denúncias de produto. Filtra por status e decide cada
 * denúncia: em análise, descartar, resolver (mantendo o produto) ou resolver
 * removendo (desativa o produto). Nota do moderador opcional por linha.
 */
export default class ProductReportsView {
  rows: any[] = [];
  loading = true;
  status = 'pending';
  notes: Record<number, string> = {};
  busy: number | null = null;

  oninit() {
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.reports.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await api('GET', `/marketplace/admin/product-reports?status=${this.status}`);
      this.rows = r.data ?? [];
    } catch {
      this.rows = [];
      app.alerts.show({ type: 'error' }, this.t('load_error'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async decide(id: number, status: string, deactivate = false) {
    this.busy = id;
    m.redraw();
    try {
      await api('PATCH', `/marketplace/admin/product-reports/${id}`, {
        status,
        deactivate_product: deactivate,
        resolution_note: this.notes[id] ?? '',
      });
      app.alerts.show({ type: 'success' }, this.t('saved'));
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('save_error'));
    } finally {
      this.busy = null;
      m.redraw();
    }
  }

  view() {
    return (
      <div className="MpReports">
        <div className="MpReports-header">
          <h2>{this.t('title')}</h2>
          <select
            className="FormControl"
            aria-label={this.t('title') as unknown as string}
            value={this.status}
            onchange={(e: Event) => {
              this.status = (e.target as HTMLSelectElement).value;
              this.load();
            }}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {this.t('status_' + s)}
              </option>
            ))}
          </select>
        </div>
        {this.loading ? (
          <LoadingIndicator />
        ) : this.rows.length === 0 ? (
          <p className="MpReports-empty">{this.t('empty')}</p>
        ) : (
          <div className="MpReports-list">{this.rows.map((r) => this.renderRow(r))}</div>
        )}
      </div>
    );
  }

  renderRow(r: any) {
    const open = r.status === 'pending' || r.status === 'reviewing';
    return (
      <div className="MpReportCard" key={r.id}>
        <div className="MpReportCard-head">
          <span className={'MpReportCard-status is-' + r.status}>{this.t('status_' + r.status)}</span>
          <strong>{r.product_name || '#' + r.product_id}</strong>
          {!r.product_active && <span className="MpReportCard-inactive">{this.t('product_inactive')}</span>}
          <span className="MpReportCard-reason">{this.t('reason_' + r.reason)}</span>
        </div>
        <div className="MpReportCard-meta">
          {this.t('by', { user: r.reporter_username || '?' })} · {r.created_at ? new Date(r.created_at).toLocaleString() : ''}
        </div>
        {r.details && <p className="MpReportCard-details">{r.details}</p>}
        {r.resolution_note && (
          <p className="MpReportCard-note">
            <strong>{this.t('note_label')}:</strong> {r.resolution_note}
          </p>
        )}
        {open && (
          <div className="MpReportCard-actions">
            <textarea
              className="FormControl MpReportCard-noteInput"
              rows="2"
              placeholder={this.t('note_placeholder') as unknown as string}
              value={this.notes[r.id] ?? ''}
              oninput={(e: InputEvent) => {
                this.notes[r.id] = (e.target as HTMLTextAreaElement).value;
              }}
            />
            <div className="MpReportCard-buttons">
              {r.status === 'pending' && (
                <Button className="Button Button--small" loading={this.busy === r.id} onclick={() => this.decide(r.id, 'reviewing')}>
                  {this.t('mark_reviewing')}
                </Button>
              )}
              <Button className="Button Button--small" loading={this.busy === r.id} onclick={() => this.decide(r.id, 'dismissed')}>
                {this.t('dismiss')}
              </Button>
              <Button
                className="Button Button--small Button--primary"
                loading={this.busy === r.id}
                onclick={() => this.decide(r.id, 'resolved', false)}
              >
                {this.t('resolve_keep')}
              </Button>
              <Button
                className="Button Button--small Button--danger"
                loading={this.busy === r.id}
                onclick={() => this.decide(r.id, 'resolved', true)}
              >
                {this.t('resolve_remove')}
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }
}
