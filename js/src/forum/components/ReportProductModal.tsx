import app from 'flarum/forum/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import { api } from '../../common/utils/api';

declare const m: any;

const REASONS = ['ip_dmca', 'prohibited', 'misleading', 'malware', 'other'];

interface ReportModalAttrs extends IInternalModalAttrs {
  productId: number;
}

/**
 * Formulário de denúncia de produto: motivo (allowlist) + detalhes opcionais.
 * Envia para /marketplace/products/{id}/report. O backend bloqueia duplicata
 * pendente do mesmo denunciante.
 */
export default class ReportProductModal extends Modal<ReportModalAttrs> {
  reason = 'ip_dmca';
  details = '';
  submitting = false;

  className() {
    return 'Modal--small ReportProductModal';
  }

  title() {
    return this.t('title');
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.report.' + k, vars);
  }

  content() {
    return (
      <div className="Modal-body">
        <div className="Form">
          <div className="Form-group">
            <label>{this.t('reason_label')}</label>
            <select
              className="FormControl"
              aria-label={this.t('reason_label') as unknown as string}
              value={this.reason}
              onchange={(e: Event) => {
                this.reason = (e.target as HTMLSelectElement).value;
              }}
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {this.t('reason_' + r)}
                </option>
              ))}
            </select>
          </div>
          <div className="Form-group">
            <label>{this.t('details_label')}</label>
            <textarea
              className="FormControl"
              rows="4"
              value={this.details}
              placeholder={this.t('details_placeholder') as unknown as string}
              oninput={(e: InputEvent) => {
                this.details = (e.target as HTMLTextAreaElement).value;
              }}
            />
          </div>
          <div className="Form-group">
            <Button
              type="button"
              className="Button Button--primary Button--block"
              loading={this.submitting}
              onclick={(e: Event) => this.onsubmit(e)}
            >
              {this.t('submit')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  onsubmit(e: Event) {
    e.preventDefault();
    this.submitting = true;
    api('POST', `/marketplace/products/${this.attrs.productId}/report`, {
      reason: this.reason,
      details: this.details,
    })
      .then(() => {
        app.alerts.show({ type: 'success' }, this.t('sent'));
        this.hide();
      })
      .catch((err: any) => {
        this.submitting = false;
        const code = err?.response?.error;
        const msg = code === 'already_reported' ? this.t('error_already_reported') : this.t('error_generic');
        app.alerts.show({ type: 'error' }, msg);
        m.redraw();
      });
  }
}
