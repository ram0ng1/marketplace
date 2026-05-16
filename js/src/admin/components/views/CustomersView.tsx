import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';

declare const m: any;

type Notification = {
  id: number;
  type: string;
  subject: string;
  body: string | null;
  email: string;
  related_type: string | null;
  related_id: number | null;
  status: 'sent' | 'failed';
  error: string | null;
  created_at: string | null;
};

export default class CustomersView {
  rows: any[] = [];
  loading = true;

  // Modal state — qual cliente está aberto e suas notificações
  notifModalUserId: number | null = null;
  notifModalUserLabel = '';
  notifications: Notification[] = [];
  notifLoading = false;
  notifExpandedId: number | null = null;

  oninit() {
    api('GET', '/marketplace/admin/customers').then((r) => {
      this.rows = r.data ?? [];
      this.loading = false;
      m.redraw();
    });
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.customers.' + k, vars);
  }

  async openNotifications(userId: number, label: string) {
    this.notifModalUserId = userId;
    this.notifModalUserLabel = label;
    this.notifications = [];
    this.notifLoading = true;
    this.notifExpandedId = null;
    m.redraw();
    try {
      const r = await api('GET', `/marketplace/admin/customers/${userId}/notifications`);
      this.notifications = r.data ?? [];
    } catch {
      this.notifications = [];
      app.alerts.show({ type: 'error' }, this.t('notif_load_error') || 'Não foi possível carregar o histórico');
    }
    this.notifLoading = false;
    m.redraw();
  }

  closeNotifications() {
    this.notifModalUserId = null;
    this.notifications = [];
    this.notifExpandedId = null;
  }

  formatDateTime(iso: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Sao_Paulo',
    });
  }

  typeLabel(type: string): string {
    const l: Record<string, string> = {
      renewal_reminder: (this.t('notif_type_renewal_reminder') as any) || 'Lembrete de renovação',
      subscription_expired: (this.t('notif_type_subscription_expired') as any) || 'Assinatura expirada',
      welcome: (this.t('notif_type_welcome') as any) || 'Boas-vindas',
      manual: (this.t('notif_type_manual') as any) || 'Manual',
    };
    return l[type] ?? type;
  }

  typeIcon(type: string): string {
    return (
      {
        renewal_reminder: 'fas fa-bell',
        subscription_expired: 'fas fa-times-circle',
        welcome: 'fas fa-hand-sparkles',
      }[type] ?? 'fas fa-envelope'
    );
  }

  view() {
    return (
      <>
        <h2>{this.t('title')}</h2>
        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.rows.length === 0 ? (
          <p>
            <em>—</em>
          </p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('name')}</th>
                <th>{this.t('email')}</th>
                <th>{this.t('orders')}</th>
                <th>{this.t('total_spent')}</th>
                <th>{this.t('last')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.rows.map((r) => (
                <tr key={r.user_id ?? r.email}>
                  <td>{r.name}</td>
                  <td>{r.email}</td>
                  <td>{r.orders_count}</td>
                  <td>{formatMoney(r.total_spent)}</td>
                  <td>{r.last_order_at ? new Date(r.last_order_at).toLocaleDateString() : '—'}</td>
                  <td className="MarketplaceAdmin-rowActions">
                    {r.user_id ? (
                      <button
                        type="button"
                        className="Button Button--link"
                        title={(this.t('view_notifications') as unknown as string) || 'Histórico de notificações'}
                        onclick={() => this.openNotifications(r.user_id, r.name + (r.email ? ` (${r.email})` : ''))}
                      >
                        <i className="fas fa-envelope" /> {this.t('notifications') || 'Notificações'}
                      </button>
                    ) : (
                      <span className="MarketplaceAdmin-helpText">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {this.notifModalUserId !== null && this.renderNotificationsModal()}
      </>
    );
  }

  renderNotificationsModal() {
    return (
      <div
        className="MpAdmin-modal"
        onclick={(e: MouseEvent) => {
          if (e.target === e.currentTarget) this.closeNotifications();
        }}
      >
        <div className="MpAdmin-modalCard">
          <div className="MpAdmin-modalHead">
            <div>
              <h3>
                <i className="fas fa-envelope" /> {this.t('notif_title') || 'Histórico de notificações'}
              </h3>
              <small>{this.notifModalUserLabel}</small>
            </div>
            <button type="button" className="MpAdminForm-close" onclick={() => this.closeNotifications()}>
              <i className="fas fa-times" />
            </button>
          </div>

          <div className="MpAdmin-modalBody">
            {this.notifLoading ? (
              <Skeleton variant="table" rows={5} />
            ) : this.notifications.length === 0 ? (
              <div className="MpAdmin-empty MpAdmin-empty--inline">
                <i className="fas fa-inbox" />
                <h3>{this.t('notif_empty_title') || 'Nenhuma notificação enviada'}</h3>
                <p>
                  {this.t('notif_empty_hint') ||
                    'Quando o sistema enviar e-mails para este cliente (lembretes, boas-vindas, etc.) eles vão aparecer aqui.'}
                </p>
              </div>
            ) : (
              <ul className="MpAdmin-notifList">
                {this.notifications.map((n) => {
                  const expanded = this.notifExpandedId === n.id;
                  return (
                    <li key={n.id} className={'MpAdmin-notifItem' + (n.status === 'failed' ? ' is-failed' : '') + (expanded ? ' is-expanded' : '')}>
                      <button
                        type="button"
                        className="MpAdmin-notifItem-head"
                        onclick={() => {
                          this.notifExpandedId = expanded ? null : n.id;
                          m.redraw();
                        }}
                      >
                        <i className={'MpAdmin-notifItem-icon ' + this.typeIcon(n.type)} />
                        <div className="MpAdmin-notifItem-body">
                          <div className="MpAdmin-notifItem-row1">
                            <span className="MpAdmin-notifItem-type">{this.typeLabel(n.type)}</span>
                            {n.status === 'failed' && (
                              <span className="MarketplaceAdmin-chip MarketplaceAdmin-chip--warn">
                                <i className="fas fa-exclamation-triangle" /> {this.t('notif_failed') || 'Falhou'}
                              </span>
                            )}
                            {n.status === 'sent' && (
                              <span className="MarketplaceAdmin-chip MarketplaceAdmin-chip--ok">
                                <i className="fas fa-check" /> {this.t('notif_sent') || 'Enviado'}
                              </span>
                            )}
                          </div>
                          <div className="MpAdmin-notifItem-subject">{n.subject}</div>
                          <div className="MpAdmin-notifItem-meta">
                            <small>{this.formatDateTime(n.created_at)}</small>
                            <small>·</small>
                            <small>{n.email}</small>
                          </div>
                        </div>
                        <i className={'fas fa-chevron-' + (expanded ? 'up' : 'down') + ' MpAdmin-notifItem-chevron'} />
                      </button>
                      {expanded && (
                        <div className="MpAdmin-notifItem-details">
                          {n.error && (
                            <div className="MpAdmin-notifItem-error">
                              <strong>{this.t('notif_error_label') || 'Erro'}:</strong> {n.error}
                            </div>
                          )}
                          {n.body && <pre className="MpAdmin-notifItem-bodyPre">{n.body}</pre>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }
}
