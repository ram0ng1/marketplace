import app from 'flarum/forum/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import { api } from '../../common/utils/api';

declare const m: any;

interface Attrs extends IInternalModalAttrs {
  orderId: number;
  orderItemId?: number | null;
  productName?: string | null;
  onSubmitted?: () => void;
}

/**
 * Modal aberto a partir de OrderDetailPage. Cliente escreve a razão e
 * confirma — backend cria RefundRequest pendente.
 *
 * Aviso explícito: produto digital geralmente não é reembolsado, então a
 * mensagem deixa claro que é "caso extremo" pra setar expectativa correta.
 */
export default class MpRefundRequestModal extends Modal<Attrs> {
  reason = '';
  submitting = false;

  className() {
    return 'Modal--small MpRefundRequestModal';
  }

  title() {
    return this.t('title');
  }

  t(k: string, vars?: any): string {
    return app.translator.trans('ramon-marketplace.forum.refund_request.' + k, vars) as unknown as string;
  }

  content() {
    const { orderItemId, productName } = this.attrs;
    const tooShort = this.reason.trim().length < 10;

    return (
      <div className="Modal-body MpRefundRequestModal-body">
        <div className="MpRefundRequestModal-warning">
          <i className="fas fa-exclamation-triangle" />
          <div>
            <strong>{this.t('warning_title')}</strong>
            <p>{this.t('warning_body')}</p>
          </div>
        </div>

        {orderItemId && productName && (
          <div className="MpRefundRequestModal-target">
            <span className="MpRefundRequestModal-targetLabel">{this.t('target_item')}</span>
            <span className="MpRefundRequestModal-targetName">{productName}</span>
          </div>
        )}

        <div className="Form-group">
          <label>{this.t('reason_label')}</label>
          <textarea
            className="FormControl"
            rows="5"
            placeholder={this.t('reason_placeholder')}
            value={this.reason}
            oninput={(e: Event) => (this.reason = (e.target as HTMLTextAreaElement).value)}
            maxlength={2000}
          />
          <p className="helpText">
            {this.reason.length}/2000 — {this.t('reason_hint')}
          </p>
        </div>

        <div className="MpRefundRequestModal-actions">
          <button type="button" className="MpBtn MpBtn--ghost" onclick={() => app.modal.close()} disabled={this.submitting}>
            {this.t('cancel')}
          </button>
          <button type="button" className="MpBtn MpBtn--primary" onclick={() => this.submit()} disabled={this.submitting || tooShort}>
            {this.submitting ? (
              <i className="fas fa-spinner fa-spin" />
            ) : (
              <>
                <i className="fas fa-paper-plane" /> {this.t('submit')}
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  async submit() {
    if (this.submitting) return;
    if (this.reason.trim().length < 10) return;
    this.submitting = true;
    m.redraw();

    try {
      const body: any = { reason: this.reason.trim() };
      if (this.attrs.orderItemId) body.order_item_id = this.attrs.orderItemId;
      await api('POST', `/marketplace/my/orders/${this.attrs.orderId}/refund-request`, body);

      app.alerts.show({ type: 'success' }, this.t('submitted'));
      this.attrs.onSubmitted?.();
      app.modal.close();
    } catch (e: any) {
      const code = e?.response?.error || 'submit_error';
      app.alerts.show({ type: 'error' }, this.t('error_' + code) || this.t('submit_error'));
      this.submitting = false;
      m.redraw();
    }
  }
}
