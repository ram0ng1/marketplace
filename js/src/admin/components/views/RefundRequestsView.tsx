import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';

declare const m: any;

type Status = 'pending' | 'approved' | 'denied' | 'cancelled' | 'all';

interface Item {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  order_id: number;
  order_reference: string;
  order_total: number;
  order_paid_at: string | null;
  order_item_id: number | null;
  product_name: string | null;
  product_type: string | null;
  reason: string;
  status: 'pending' | 'approved' | 'denied' | 'cancelled';
  admin_response: string | null;
  refund_amount: number | null;
  stripe_refund_id: string | null;
  revoked_license: boolean;
  decided_by_name: string | null;
  decided_at: string | null;
  created_at: string;
}

export default class RefundRequestsView {
  items: Item[] = [];
  loading = true;
  status: Status = 'pending';
  pendingCount = 0;

  // Modal state — sem usar Flarum Modal porque é inline no painel admin
  acting: number | null = null;
  decisionFor: Item | null = null;
  response = '';
  amount: number | null = null;
  triggerStripe = true;
  revokeLicense = false;

  oninit() {
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    const r = await api('GET', `/marketplace/admin/refund-requests?status=${this.status}`);
    this.items = r.data || [];
    this.pendingCount = r.meta?.pending_count || 0;
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.refund_requests.' + k, vars);
  }

  formatDate(iso: string | null) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  startDecision(item: Item) {
    this.decisionFor = item;
    this.response = '';
    this.amount = item.order_total;
    this.triggerStripe = !!item.stripe_refund_id ? false : true;
    this.revokeLicense = !!item.product_name; // default: se tem produto, revoga
    m.redraw();
  }

  cancelDecision() {
    this.decisionFor = null;
    this.response = '';
    m.redraw();
  }

  async decide(action: 'approve' | 'deny') {
    if (!this.decisionFor) return;
    if (this.response.trim().length < 5) {
      app.alerts.show({ type: 'error' }, this.t('response_too_short'));
      return;
    }
    this.acting = this.decisionFor.id;
    m.redraw();

    try {
      const body: any = {
        action,
        admin_response: this.response.trim(),
      };
      if (action === 'approve') {
        body.refund_amount = this.amount;
        body.trigger_stripe = this.triggerStripe;
        body.revoke_license = this.revokeLicense;
      }
      await api('PATCH', `/marketplace/admin/refund-requests/${this.decisionFor.id}`, body);
      app.alerts.show({ type: 'success' }, this.t('decided_' + action));
      this.cancelDecision();
      this.load();
    } catch (e: any) {
      const code = e?.response?.error || 'decision_error';
      const msg = e?.response?.message;
      app.alerts.show({ type: 'error' }, msg || this.t('error_' + code) || code);
      this.acting = null;
      m.redraw();
    }
  }

  view() {
    return (
      <div className="MpRefundAdmin">
        <div className="MarketplaceAdmin-header">
          <h2>
            {this.t('title')}
            {this.pendingCount > 0 && <span className="MpRefundAdmin-badge">{this.pendingCount}</span>}
          </h2>
          <div className="MarketplaceAdmin-actions">
            <select
              className="FormControl"
              value={this.status}
              onchange={(e: Event) => {
                this.status = (e.target as HTMLSelectElement).value as Status;
                this.load();
              }}
            >
              <option value="pending">{this.t('filter_pending')}</option>
              <option value="approved">{this.t('filter_approved')}</option>
              <option value="denied">{this.t('filter_denied')}</option>
              <option value="all">{this.t('filter_all')}</option>
            </select>
          </div>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.items.length === 0 ? (
          <div className="MpRefundAdmin-empty">
            <i className="fas fa-inbox" />
            <p>{this.t('empty')}</p>
          </div>
        ) : (
          <div className="MpRefundAdmin-list">{this.items.map((it) => this.renderItem(it))}</div>
        )}

        {this.decisionFor && this.renderDecisionPanel()}
      </div>
    );
  }

  renderItem(it: Item) {
    return (
      <div className={`MpRefundCard MpRefundCard--${it.status}`} key={it.id}>
        <div className="MpRefundCard-head">
          <div className="MpRefundCard-headLeft">
            <span className={`MpChip MpChip--${it.status}`}>{this.t('status_' + it.status)}</span>
            <strong>#{it.order_reference}</strong>
            <span className="MpRefundCard-amount">{formatMoney(it.order_total)}</span>
          </div>
          <div className="MpRefundCard-headRight">
            <small>{this.formatDate(it.created_at)}</small>
          </div>
        </div>

        <div className="MpRefundCard-body">
          <div className="MpRefundCard-customer">
            <i className="fas fa-user" /> <strong>{it.user_name}</strong>
            <small>{it.user_email}</small>
          </div>

          {it.product_name && (
            <div className="MpRefundCard-product">
              <i className="fas fa-box" /> {it.product_name}
              {it.product_type && <span className="MpRefundCard-typeChip">{it.product_type}</span>}
            </div>
          )}

          <div className="MpRefundCard-reason">
            <span className="MpRefundCard-label">{this.t('reason')}</span>
            <p>{it.reason}</p>
          </div>

          {it.admin_response && (
            <div className="MpRefundCard-response">
              <span className="MpRefundCard-label">
                {this.t('response_from')} {it.decided_by_name} · {this.formatDate(it.decided_at)}
              </span>
              <p>{it.admin_response}</p>
              {it.status === 'approved' && (
                <div className="MpRefundCard-meta">
                  {it.refund_amount !== null && (
                    <span>
                      <i className="fas fa-dollar-sign" /> {formatMoney(it.refund_amount)}
                    </span>
                  )}
                  {it.stripe_refund_id && (
                    <span>
                      <i className="fab fa-stripe" /> {it.stripe_refund_id}
                    </span>
                  )}
                  {it.revoked_license && (
                    <span>
                      <i className="fas fa-key" /> {this.t('license_revoked')}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {it.status === 'pending' && (
          <div className="MpRefundCard-actions">
            <button
              type="button"
              className="MpBtn MpBtn--outline MpBtn--small"
              onclick={() => this.startDecision(it)}
              disabled={this.acting === it.id}
            >
              <i className="fas fa-gavel" /> {this.t('decide')}
            </button>
          </div>
        )}
      </div>
    );
  }

  renderDecisionPanel() {
    const it = this.decisionFor!;
    return (
      <div className="MpRefundDecision-overlay" onclick={() => this.cancelDecision()}>
        <div className="MpRefundDecision" onclick={(e: Event) => e.stopPropagation()}>
          <header className="MpRefundDecision-head">
            <h3>{this.t('decide_title', { ref: it.order_reference })}</h3>
            <button type="button" className="MpRefundDecision-close" onclick={() => this.cancelDecision()}>
              <i className="fas fa-times" />
            </button>
          </header>

          <div className="MpRefundDecision-body">
            <div className="MpRefundDecision-summary">
              <div>
                <strong>{it.user_name}</strong> · {it.user_email}
              </div>
              <div>
                {this.t('order_total')}: <strong>{formatMoney(it.order_total)}</strong>
              </div>
              {it.product_name && (
                <div>
                  {this.t('product')}: <strong>{it.product_name}</strong>
                </div>
              )}
            </div>

            <div className="Form-group">
              <label>{this.t('customer_reason')}</label>
              <blockquote className="MpRefundDecision-reason">{it.reason}</blockquote>
            </div>

            <div className="Form-group">
              <label>{this.t('your_response')} *</label>
              <textarea
                className="FormControl"
                rows="3"
                value={this.response}
                placeholder={this.t('response_placeholder')}
                oninput={(e: Event) => (this.response = (e.target as HTMLTextAreaElement).value)}
                maxlength={2000}
              />
            </div>

            <details className="MpRefundDecision-advanced" open>
              <summary>{this.t('approval_options')}</summary>

              <div className="Form-group">
                <label>{this.t('refund_amount')}</label>
                <input
                  type="number"
                  className="FormControl"
                  step="0.01"
                  min="0"
                  max={it.order_total}
                  value={this.amount ?? ''}
                  oninput={(e: Event) => (this.amount = parseFloat((e.target as HTMLInputElement).value) || 0)}
                />
                <p className="helpText">{this.t('refund_amount_hint', { max: formatMoney(it.order_total) })}</p>
              </div>

              <div className="Form-group">
                <label className="MarketplaceToggle">
                  <input
                    type="checkbox"
                    checked={this.triggerStripe}
                    onchange={(e: Event) => (this.triggerStripe = (e.target as HTMLInputElement).checked)}
                  />{' '}
                  {this.t('trigger_stripe')}
                </label>
                <p className="helpText" style={{ marginTop: 4 }}>
                  {this.t('trigger_stripe_hint')}
                </p>
              </div>

              <div className="Form-group">
                <label className="MarketplaceToggle">
                  <input
                    type="checkbox"
                    checked={this.revokeLicense}
                    onchange={(e: Event) => (this.revokeLicense = (e.target as HTMLInputElement).checked)}
                  />{' '}
                  {this.t('revoke_license')}
                </label>
                <p className="helpText" style={{ marginTop: 4 }}>
                  {this.t('revoke_license_hint')}
                </p>
              </div>
            </details>
          </div>

          <footer className="MpRefundDecision-foot">
            <button type="button" className="MpBtn MpBtn--ghost" onclick={() => this.cancelDecision()} disabled={this.acting !== null}>
              {this.t('cancel')}
            </button>
            <button type="button" className="MpBtn MpBtn--outline" onclick={() => this.decide('deny')} disabled={this.acting !== null}>
              <i className="fas fa-times-circle" /> {this.t('deny')}
            </button>
            <button type="button" className="MpBtn MpBtn--primary" onclick={() => this.decide('approve')} disabled={this.acting !== null}>
              {this.acting !== null ? (
                <i className="fas fa-spinner fa-spin" />
              ) : (
                <>
                  <i className="fas fa-check-circle" /> {this.t('approve')}
                </>
              )}
            </button>
          </footer>
        </div>
      </div>
    );
  }
}
