import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type Status = 'pending' | 'approved' | 'denied' | 'cancelled';

type Item = {
  id: number;
  order_id: number;
  order_item_id: number | null;
  product_name: string | null;
  reason: string;
  status: Status;
  admin_response: string | null;
  refund_amount: number | null;
  created_at: string;
  decided_at: string | null;
};

/**
 * Página /my/refund-requests — lista das solicitações abertas pelo
 * cliente. Padrão visual MP: header com title+count, toolbar com search+
 * filters+CTA, lista de cards estilo MpOrders.
 *
 * Se setting marketplace.refund_requests_enabled=0, redireciona pro hub
 * (defesa em profundidade — a rota PHP/JS já não é registrada nesse caso).
 */
export default class MyRefundRequestsPage extends Page {
  items: Item[] = [];
  loading = true;
  search = '';
  filter: 'all' | Status = 'all';
  private _loadStarted = false;
  private _disabled = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpRefundRequests-body';

    // Defesa em profundidade: se admin desativou via toggle, manda
    // pro hub. PHP/JS já não registram a rota nesse caso, mas se o JS
    // antigo ficou em cache, o usuário ainda é redirecionado.
    if (!app.forum?.attribute('marketplace_refund_requests_enabled')) {
      this._disabled = true;
      // setTimeout pra não quebrar o ciclo do oninit do Mithril
      setTimeout(() => m.route.set(app.route('marketplace.account')), 0);
      return;
    }

    app.setTitle(extractText(this.t('page_title')));
    if (!loginGuard()) return;
    this._loadStarted = true;
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.refund_request.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await apiPreload('refund_requests', '/marketplace/my/refund-requests');
      this.items = r.data || [];
    } catch {
      this.items = [];
    }
    this.loading = false;
    m.redraw();
  }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    });
  }

  filtered(): Item[] {
    let list = this.items;
    if (this.filter !== 'all') list = list.filter((i) => i.status === this.filter);
    const q = this.search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (i) => (i.product_name || '').toLowerCase().includes(q) || String(i.order_id).includes(q) || i.reason.toLowerCase().includes(q)
      );
    }
    return list;
  }

  view() {
    if (this._disabled) return null;
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }

    const list = this.filtered();
    const counts = {
      pending: this.items.filter((i) => i.status === 'pending').length,
      approved: this.items.filter((i) => i.status === 'approved').length,
      denied: this.items.filter((i) => i.status === 'denied').length,
    };

    return (
      <div className="MpRefundRequests">
        {MpNavHelper()}
        <header className="MpRefundRequests-header">
          <div className="MpRefundRequests-headerTitle">
            <h1>{this.t('page_title')}</h1>
            <span className="MpRefundRequests-count">
              {this.items.length} {this.t('total_count') || 'solicitações'}
            </span>
          </div>
        </header>

        <section className="MpRefundRequests-section">
          <div className="MpRefundRequests-toolbar">
            <div className="MpRefundRequests-searchWrap">
              <i className="fas fa-search" />
              <input
                type="text"
                placeholder={(this.t('search_placeholder') as unknown as string) || 'Buscar por produto, pedido ou motivo...'}
                value={this.search}
                oninput={(e: InputEvent) => {
                  this.search = (e.target as HTMLInputElement).value;
                  m.redraw();
                }}
              />
            </div>
            <div className="MpRefundRequests-filters">
              {(
                [
                  { k: 'all', label: this.t('filter_all') },
                  { k: 'pending', label: this.t('filter_pending'), count: counts.pending },
                  { k: 'approved', label: this.t('filter_approved'), count: counts.approved },
                  { k: 'denied', label: this.t('filter_denied'), count: counts.denied },
                ] as const
              ).map((f) => (
                <button
                  type="button"
                  key={f.k}
                  className={`MpRefundRequests-filter ${this.filter === f.k ? 'is-active' : ''}`}
                  onclick={() => {
                    this.filter = f.k as any;
                    m.redraw();
                  }}
                >
                  {f.label}
                  {(f as any).count !== undefined && (f as any).count > 0 && <span className="MpRefundRequests-filterBadge">{(f as any).count}</span>}
                </button>
              ))}
            </div>
            <a href={app.route('marketplace.orders')} config={m.route.link} className="MpBtn MpBtn--outline MpRefundRequests-ordersBtn">
              <i className="fas fa-receipt" /> {this.t('go_orders') || 'Ver pedidos'}
            </a>
          </div>

          {this.loading ? (
            this.renderSkeleton()
          ) : list.length === 0 ? (
            this.renderEmpty()
          ) : (
            <div className="MpRefundRequests-list">{list.map((it) => this.renderCard(it))}</div>
          )}
        </section>
      </div>
    );
  }

  renderCard(it: Item) {
    return (
      <div className={`MpRefundRequests-card MpRefundRequests-card--${it.status}`} key={it.id}>
        {/* Head: status + pedido + data + valor (se decidido) */}
        <div className="MpRefundRequests-cardHead">
          <div className="MpRefundRequests-cardHeadLeft">
            <span className={`MpChip MpChip--${it.status}`}>{this.t('status_' + it.status)}</span>
            <a href={app.route('marketplace.order.detail', { id: it.order_id })} config={m.route.link} className="MpRefundRequests-cardOrder">
              {this.t('order') || 'Pedido'} #{it.order_id}
            </a>
          </div>
          <div className="MpRefundRequests-cardHeadRight">
            <span className="MpRefundRequests-cardDate">{this.formatDate(it.created_at)}</span>
            {it.status === 'approved' && it.refund_amount !== null && (
              <span className="MpRefundRequests-cardAmount">
                <i className="fas fa-undo-alt" /> {formatMoney(it.refund_amount)}
              </span>
            )}
          </div>
        </div>

        {/* Body: produto (se específico) + motivo + resposta */}
        <div className="MpRefundRequests-cardBody">
          {it.product_name && (
            <div className="MpRefundRequests-cardProduct">
              <i className="fas fa-box" />
              <span>{it.product_name}</span>
            </div>
          )}

          <div className="MpRefundRequests-block">
            <span className="MpRefundRequests-label">{this.t('your_reason') || 'Seu motivo'}</span>
            <p>{it.reason}</p>
          </div>

          {it.admin_response && (
            <div className="MpRefundRequests-block MpRefundRequests-block--response">
              <span className="MpRefundRequests-label">
                <i className="fas fa-reply" /> {this.t('admin_response') || 'Resposta do administrador'}
                <small>· {this.formatDate(it.decided_at)}</small>
              </span>
              <p>{it.admin_response}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  renderEmpty() {
    return (
      <div className="MpRefundRequests-empty">
        <i className="fas fa-undo-alt" />
        <p>
          {this.filter === 'all'
            ? this.t('empty_all') || 'Você ainda não solicitou nenhum reembolso. Quando precisar, abra uma solicitação a partir do detalhe do pedido.'
            : this.t('empty_filter') || 'Tente outro filtro acima.'}
        </p>
        <a href={app.route('marketplace.orders')} config={m.route.link} className="MpBtn MpBtn--primary">
          <i className="fas fa-receipt" /> {this.t('go_orders') || 'Ver meus pedidos'}
        </a>
      </div>
    );
  }

  /** Espelha o .MpRefundRequests-card real: head (pedido | data/valor) + produto. */
  renderSkeleton() {
    return (
      <div className="MpRefundRequests-list MpSkel-mirror" aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={String(i)} className="MpRefundRequests-card">
            <div className="MpRefundRequests-cardHead">
              <div className="MpRefundRequests-cardHeadLeft">
                <div className="MpSkel MpSkel--chip MpSkel--chip-md" />
                <div className="MpSkel MpSkel--line MpSkel--tx-md" />
              </div>
              <div className="MpRefundRequests-cardHeadRight">
                <div className="MpSkel MpSkel--line MpSkel--tx-sm" />
                <div className="MpSkel MpSkel--amount" />
              </div>
            </div>
            <div className="MpRefundRequests-cardBody">
              <div className="MpSkel MpSkel--line MpSkel--w-60" />
              <div className="MpSkel MpSkel--line MpSkel--w-30" />
            </div>
          </div>
        ))}
      </div>
    );
  }
}
