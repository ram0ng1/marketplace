import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';
import { formatMoney } from '../../../common/utils/currency';

interface Attrs {
  orderId: number;
  page: any;
}

export default class OrderDetailView {
  order: any = null;
  loading = true;
  loadError: string | null = null;
  saving = false;

  // Activation panel state
  actData: any = null;
  actLoading = false;
  actSaving = false;
  actNotes = '';
  actMarkActivated = false;
  actValueMap: Record<number, string> = {};

  oninit(vnode: { attrs: Attrs }) {
    this.load(vnode.attrs.orderId);
  }

  async load(id: number) {
    this.loading = true;
    this.loadError = null;
    m.redraw();
    try {
      const r = await api('GET', `/marketplace/admin/orders/${id}`);
      this.order = r.data;
    } catch (e: any) {
      this.order = null;
      this.loadError = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
    if (this.order?.has_manual_activation) {
      this.loadActivation(id);
    }
  }

  async loadActivation(orderId: number) {
    this.actLoading = true;
    try {
      const r = await api('GET', `/marketplace/admin/order-activation?order_id=${orderId}`);
      this.actData = r.data;
      this.actNotes = this.actData?.activation?.admin_notes ?? '';
      this.actMarkActivated = this.actData?.activation?.status === 'activated';
      this.actValueMap = {};
      for (const v of this.actData?.activation?.values ?? []) {
        if (v.field_id != null) this.actValueMap[v.field_id] = v.value;
      }
    } catch (e) {
      // Carregar campos de ativação é best-effort: se falhar, a aba de
      // ativação fica vazia mas o pedido em si segue acessível. Loga pra
      // admin saber se o endpoint quebrou.
      console.warn('[marketplace admin] activation load failed:', e);
    } finally {
      this.actLoading = false;
      m.redraw();
    }
  }

  async saveActivation() {
    if (!this.order || this.actSaving) return;
    this.actSaving = true;
    try {
      const fields: any[] = this.actData?.fields ?? [];
      const values = fields.map((f: any, i: number) => ({
        field_id: f.id,
        label: f.label,
        value: this.actValueMap[f.id] ?? '',
        sort_order: i,
      }));
      const r = await api('POST', `/marketplace/admin/order-activation?order_id=${this.order.id}`, {
        admin_notes: this.actNotes,
        mark_activated: !!this.actMarkActivated,
        values,
      });
      const updated = r.data;
      this.actData!.activation = updated;
      this.actNotes = updated.admin_notes ?? '';
      this.actMarkActivated = updated.status === 'activated';
      if (this.order.status !== updated.order_status) {
        this.order.status = updated.order_status;
      }
      app.alerts.show({ type: 'success' }, this.t('orders.activation_saved'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('orders.activation_error'));
    } finally {
      this.actSaving = false;
      m.redraw();
    }
  }

  async save() {
    this.saving = true;
    try {
      await api('PATCH', `/marketplace/admin/orders/${this.order.id}`, {
        status: this.order.status,
        payment_status: this.order.payment_status,
      });
      app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.admin.orders.saved'));
    } catch (e: any) {
      // Antes era try/finally sem catch — alerta de "saved" aparecia mesmo
      // em falha. Agora informa explicitamente o erro.
      const code = e?.response?.error || 'save_failed';
      app.alerts.show({ type: 'error' }, this.t('orders.save_error_' + code, { fallback: this.t('orders.save_error') || 'Falha ao salvar.' }));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.' + k, vars);
  }

  async adjustDownload(itemId: number, action: 'grant' | 'reset' | 'set_limit' | 'unlimited', extra: any = {}) {
    try {
      const r = await api('PATCH', `/marketplace/admin/order-items/${itemId}/download`, { action, ...extra });
      const item = this.order.items.find((i: any) => i.id === itemId);
      if (item && r.data) {
        item.download_count = r.data.download_count;
        item.download_limit = r.data.download_limit;
      }
      app.alerts.show({ type: 'success' }, this.t('orders.download_saved'));
    } catch (e: any) {
      const err = e?.response?.error ?? 'generic';
      app.alerts.show({ type: 'error' }, this.t('orders.download_error_' + err, { fallback: 'Erro' }));
    } finally {
      m.redraw();
    }
  }

  view() {
    if (this.loading) return <Skeleton variant="table" rows={5} />;
    if (this.loadError) {
      return (
        <EmptyState
          icon="fa-exclamation-triangle"
          title={(this.t('orders.load_error_title') as unknown as string) || 'Falha ao carregar pedido'}
          description={
            this.t('orders.load_error_' + this.loadError, {
              fallback: 'Não foi possível buscar o pedido. Verifique a conexão e tente novamente.',
            }) as unknown as string
          }
          cta={{
            label: (this.t('orders.retry') as unknown as string) || 'Tentar novamente',
            icon: 'fa-sync-alt',
            onclick: () => this.load((this as any).attrs?.orderId ?? this.order?.id),
          }}
        />
      );
    }
    if (!this.order) return <Skeleton variant="table" rows={5} />;
    const o = this.order;
    const base = app.route('extension', { id: 'ramon-marketplace' });
    const baseAbs = app.forum.attribute('baseUrl') + '/admin' + base;
    return (
      <div className="MarketplaceAdmin-orderDetail">
        <p>
          <a
            href={baseAbs + '?tab=orders'}
            onclick={(e: MouseEvent) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              m.route.set(base + '?tab=orders');
            }}
          >
            ← {this.t('orders.title')}
          </a>
        </p>
        <h2>
          #{o.id} — {o.reference}
        </h2>
        <p className="helpText">
          {o.created_at && new Date(o.created_at).toLocaleString()}
          {o.paid_at && (
            <span>
              {' '}
              · {this.t('orders.paid_at')}: {new Date(o.paid_at).toLocaleString()}
            </span>
          )}
        </p>

        <div className="MarketplaceAdmin-row2">
          <div className="Form-group">
            <label>{this.t('orders.status')}</label>
            <select className="FormControl" value={o.status} onchange={(e: Event) => (o.status = (e.target as HTMLSelectElement).value)}>
              {['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="Form-group">
            <label>{this.t('orders.payment')}</label>
            <select
              className="FormControl"
              value={o.payment_status}
              onchange={(e: Event) => (o.payment_status = (e.target as HTMLSelectElement).value)}
            >
              {['pending', 'paid', 'failed', 'refunded'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <Button className="Button Button--primary" loading={this.saving} onclick={() => this.save()}>
          {this.t('orders.update')}
        </Button>

        <h3>{this.t('orders.items')}</h3>
        <table className="MarketplaceAdmin-table">
          <thead>
            <tr>
              <th>{this.t('orders.item_product')}</th>
              <th>{this.t('orders.item_qty')}</th>
              <th>{this.t('orders.item_price')}</th>
              <th>{this.t('orders.item_total')}</th>
              <th>{this.t('orders.item_downloads')}</th>
            </tr>
          </thead>
          <tbody>
            {o.items.map((it: any) => (
              <tr key={it.id}>
                <td>
                  {it.product_name}
                  <small style={{ display: 'block', color: 'var(--mp-muted)' }}>{it.product_type}</small>
                </td>
                <td>{it.quantity}</td>
                <td>{formatMoney(it.price)}</td>
                <td>{formatMoney(it.price * it.quantity)}</td>
                <td>{it.product_type === 'digital' ? this.renderDownloadControls(it) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3>{this.t('orders.customer')}</h3>
        <address>
          {o.full_name}
          <br />
          {o.email}
          <br />
          {o.phone}
          <br />
          {o.address1 && (
            <>
              {o.address1}
              {o.address2 ? ', ' + o.address2 : ''}
              <br />
              {o.city} {o.postcode}
              <br />
              {o.country}
            </>
          )}
        </address>

        <h3>{this.t('orders.totals')}</h3>
        <p>
          {this.t('orders.totals_breakdown', {
            subtotal: formatMoney(o.subtotal),
            shipping: formatMoney(o.shipping_cost),
            total: formatMoney(o.total),
          })}
        </p>

        {o.has_manual_activation && this.renderActivationPanel()}
      </div>
    );
  }

  renderActivationPanel() {
    if (this.actLoading || !this.actData) {
      return (
        <div className="MpActPanel">
          <div className="MpActPanel-header">
            <h3>{this.t('orders.activation_title')}</h3>
          </div>
          <Skeleton variant="table" rows={5} />
        </div>
      );
    }

    const d = this.actData;
    const act = d.activation;
    const isActivated = act?.status === 'activated';

    return (
      <div className={`MpActPanel ${isActivated ? 'MpActPanel--activated' : 'MpActPanel--pending'}`}>
        <div className="MpActPanel-header">
          <h3>
            <i className={isActivated ? 'fas fa-check-circle' : 'fas fa-bolt'} /> {this.t('orders.activation_title')}
          </h3>
          <span className={`MpActPanel-status MpActPanel-status--${isActivated ? 'activated' : 'pending'}`}>
            <span className="MpActPanel-status-dot" />
            {isActivated ? this.t('orders.activation_activated') : this.t('orders.activation_pending')}
          </span>
        </div>

        <div className="MpActPanel-section">
          <label className="MpActPanel-label">
            <i className="fas fa-sticky-note" /> {this.t('orders.activation_notes_label')}
          </label>
          <textarea
            className="FormControl"
            rows="3"
            placeholder={this.t('orders.activation_notes_placeholder') as unknown as string}
            value={this.actNotes}
            disabled={isActivated}
            oninput={(e: InputEvent) => {
              this.actNotes = (e.target as HTMLTextAreaElement).value;
            }}
          />
        </div>

        <div className="MpActPanel-section">
          <label className="MpActPanel-label">
            <i className="fas fa-list-ul" /> {this.t('orders.activation_values_title') || 'Dados a entregar ao cliente'}
          </label>

          {d.fields.length === 0 ? (
            <div className="MpActPanel-empty">
              <i className="fas fa-info-circle" /> {this.t('orders.activation_no_fields')}
            </div>
          ) : (
            <div className="MpActPanel-fields">
              {d.fields.map((f: any) => {
                const fromCustomer = !!f.prompt_at_checkout;
                return (
                  <div className={`MpActPanel-field ${fromCustomer ? 'MpActPanel-field--customer' : ''}`} key={f.id}>
                    <div className="MpActPanel-field-head">
                      <span className="MpActPanel-field-label">{f.label}</span>
                      {f.required && (
                        <span className="MpActPanel-field-required" title={this.t('orders.activation_field_required') as unknown as string}>
                          <i className="fas fa-asterisk" />
                        </span>
                      )}
                      {fromCustomer && (
                        <span className="MpActPanel-field-source">
                          <i className="fas fa-user" /> {this.t('orders.activation_field_from_customer') || 'Preenchido pelo cliente'}
                        </span>
                      )}
                    </div>
                    {f.type === 'textarea' ? (
                      <textarea
                        className="FormControl"
                        rows="3"
                        value={this.actValueMap[f.id] ?? ''}
                        readonly={fromCustomer}
                        disabled={!fromCustomer && isActivated}
                        placeholder={this.t('orders.activation_field_value_placeholder') as unknown as string}
                        oninput={(e: InputEvent) => {
                          this.actValueMap[f.id] = (e.target as HTMLTextAreaElement).value;
                        }}
                      />
                    ) : (
                      <input
                        className="FormControl"
                        value={this.actValueMap[f.id] ?? ''}
                        readonly={fromCustomer}
                        disabled={!fromCustomer && isActivated}
                        placeholder={this.t('orders.activation_field_value_placeholder') as unknown as string}
                        oninput={(e: InputEvent) => {
                          this.actValueMap[f.id] = (e.target as HTMLInputElement).value;
                        }}
                      />
                    )}
                    {f.instruction_image_url && (
                      <div className="MpActPanel-manual">
                        <span className="MpActPanel-manual-tag">
                          <i className="fas fa-book-open" /> {this.t('orders.activation_manual_label') || 'Manual visual (visível ao cliente)'}
                        </span>
                        <a href={f.instruction_image_url} target="_blank" rel="noopener">
                          <img src={f.instruction_image_url} alt={f.label} />
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {!isActivated && (
          <div className="MpActPanel-footer">
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={this.actMarkActivated}
                onchange={(e: Event) => {
                  this.actMarkActivated = (e.target as HTMLInputElement).checked;
                  m.redraw();
                }}
              />
              <span className="MarketplaceToggle-track" />
              <span className="MarketplaceToggle-label">
                {this.t('orders.activation_mark_activated')}
                <small>{this.t('orders.activation_mark_hint')}</small>
              </span>
            </label>
            <Button className="Button Button--primary" loading={this.actSaving} onclick={() => this.saveActivation()}>
              <i className="fas fa-check" /> {this.t('orders.activation_save')}
            </Button>
          </div>
        )}

        {/* Cancelar pedido: disponível enquanto NÃO está Cancelled/Refunded.
            Atalho pra "encerrar tudo deste pedido" sem ter que ir em
            Subscriptions cancelar manualmente — o backend já cancela as
            subs vinculadas (locais E Stripe). */}
        {!['Cancelled', 'Refunded'].includes(this.order.status) && (
          <div className="MpActPanel-cancel">
            <Button className="Button MpBtn--danger" loading={this.actCancelling} onclick={() => this.cancelOrder()}>
              <i className="fas fa-ban" /> {this.t('orders.cancel_order') || 'Cancelar pedido'}
            </Button>
            <small>{this.t('orders.cancel_order_hint') || 'Encerra o pedido e cancela todas as assinaturas vinculadas.'}</small>
          </div>
        )}
      </div>
    );
  }

  actCancelling = false;
  async cancelOrder() {
    if (this.actCancelling) return;
    const ok = await confirmAsync({
      title: (this.t('orders.cancel_order_title') as unknown as string) || 'Cancelar pedido',
      message:
        (this.t('orders.cancel_order_confirm') as unknown as string) ||
        'Cancelar este pedido? As assinaturas vinculadas também serão canceladas. Esta ação não pode ser desfeita.',
      confirmLabel: (this.t('orders.cancel_order_action') as unknown as string) || 'Cancelar pedido',
      danger: true,
    });
    if (!ok) return;
    this.actCancelling = true;
    m.redraw();
    try {
      const r = await api('PATCH', `/marketplace/admin/orders/${this.order.id}`, {
        status: 'Cancelled',
      });
      this.order.status = r.data.status;
      this.order.payment_status = r.data.payment_status;
      app.alerts.show({ type: 'success' }, this.t('orders.cancel_order_success') || 'Pedido cancelado.');
    } catch {
      app.alerts.show({ type: 'error' }, this.t('orders.cancel_order_error') || 'Não foi possível cancelar o pedido.');
    } finally {
      this.actCancelling = false;
      m.redraw();
    }
  }

  renderDownloadControls(it: any) {
    const unlimited = it.download_limit === 0;
    const exhausted = !unlimited && it.download_count >= it.download_limit;
    return (
      <div className="MarketplaceAdmin-downloadCell">
        <div className="MarketplaceAdmin-downloadStatus">
          <strong>{it.download_count}</strong>
          <span style={{ color: 'var(--mp-muted)' }}>/</span>
          <span>{unlimited ? '∞' : it.download_limit}</span>
          {exhausted && (
            <span className="MarketplaceBadge MarketplaceBadge--disabled" style={{ marginLeft: 6 }}>
              {this.t('orders.download_exhausted')}
            </span>
          )}
        </div>
        <div className="MarketplaceAdmin-downloadActions">
          <button
            type="button"
            className="Button Button--text"
            title={this.t('orders.download_grant') as unknown as string}
            onclick={() => {
              const n = parseInt(prompt(this.t('orders.download_grant_prompt') as unknown as string, '1') || '0', 10);
              if (n > 0) this.adjustDownload(it.id, 'grant', { amount: n });
            }}
          >
            <i className="fas fa-plus-circle" /> {this.t('orders.download_grant')}
          </button>
          <button
            type="button"
            className="Button Button--text"
            title={this.t('orders.download_reset') as unknown as string}
            onclick={async () => {
              const ok = await confirmAsync({
                title: (this.t('orders.download_reset') as unknown as string) || 'Zerar downloads',
                message: this.t('orders.download_reset_confirm') as unknown as string,
                confirmLabel: (this.t('orders.download_reset') as unknown as string) || 'Zerar',
              });
              if (ok) this.adjustDownload(it.id, 'reset');
            }}
          >
            <i className="fas fa-undo" /> {this.t('orders.download_reset')}
          </button>
          {unlimited ? (
            <button
              type="button"
              className="Button Button--text"
              onclick={() => {
                const n = parseInt(prompt(this.t('orders.download_set_prompt') as unknown as string, '5') || '0', 10);
                if (n >= 0) this.adjustDownload(it.id, 'set_limit', { limit: n });
              }}
            >
              <i className="fas fa-sliders-h" /> {this.t('orders.download_set_limit')}
            </button>
          ) : (
            <button
              type="button"
              className="Button Button--text"
              onclick={async () => {
                const ok = await confirmAsync({
                  title: (this.t('orders.download_unlimited') as unknown as string) || 'Downloads ilimitados',
                  message: this.t('orders.download_unlimited_confirm') as unknown as string,
                  confirmLabel: (this.t('orders.download_unlimited') as unknown as string) || 'Tornar ilimitado',
                });
                if (ok) this.adjustDownload(it.id, 'unlimited');
              }}
            >
              <i className="fas fa-infinity" /> {this.t('orders.download_unlimited')}
            </button>
          )}
        </div>
      </div>
    );
  }
}
