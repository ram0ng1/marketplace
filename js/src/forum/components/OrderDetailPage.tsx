import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import MpSkeleton from './MpSkeleton';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';
import MpRefundRequestModal from './MpRefundRequestModal';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

type OrderItem = {
  id: number;
  product_id: number;
  product_name: string;
  product_type?: 'physical' | 'digital' | 'service' | 'course';
  product_image?: string | null;
  package_name?: string | null;
  slug?: string | null;
  is_composer?: boolean;
  is_service?: boolean;
  is_course?: boolean;
  course_id?: number | null;
  manual_activation?: boolean;
  is_pool?: boolean;
  quantity: number;
  price: number;
  download_count?: number;
  download_limit?: number;
  can_download?: boolean;
};

export default class OrderDetailPage extends Page {
  order: any = null;
  loading = true;
  refundRequests: any[] = [];
  /**
   * Estado do último fetch. `null` = sucesso ou ainda carregando;
   * `'not_found'` = backend respondeu 404 (pedido inexistente ou de outro
   * usuário); `'fetch_failed'` = falha de rede/5xx. UI usa pra mostrar
   * mensagens distintas em vez de cair na home page silenciosamente.
   */
  loadError: 'not_found' | 'fetch_failed' | null = null;

  private _loadStarted = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpOrderDetail-body';
    if (!loginGuard()) return;
    this._loadStarted = true;
    const id = m.route.param('id');
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.my_orders.title')));
    api('GET', `/marketplace/my/orders/${id}`)
      .then((r) => {
        this.order = r.data;
        this.loadError = null;
        if (this.order?.reference) {
          app.setTitle(
            extractText(app.translator.trans('ramon-marketplace.forum.order.title_with_ref', { reference: this.order.reference })) ||
              `Pedido ${this.order.reference}`
          );
        }
        this.loading = false;
        m.redraw();
        this.loadRefundRequests(id);
      })
      .catch((err: any) => {
        const status = Number(err?.status ?? err?.xhr?.status ?? 0);
        this.loadError = status === 404 || status === 403 ? 'not_found' : 'fetch_failed';
        this.loading = false;
        m.redraw();
      });
  }

  loadRefundRequests(orderId: string | number) {
    if (!app.forum.attribute('marketplace_refund_requests_enabled')) return;
    api('GET', `/marketplace/my/refund-requests?order_id=${orderId}`)
      .then((r) => {
        this.refundRequests = r.data || [];
        m.redraw();
      })
      .catch(() => {});
  }

  /** Calcula se o cliente ainda pode abrir solicitação (janela ativa, sem pendente). */
  canRequestRefund(): { eligible: boolean; reason?: string } {
    if (!app.forum.attribute('marketplace_refund_requests_enabled')) {
      return { eligible: false };
    }
    if (!this.order || this.order.payment_status !== 'paid') {
      return { eligible: false, reason: 'not_paid' };
    }
    const window = Number(app.forum.attribute('marketplace_refund_request_window_days') || 14);
    const startedAt = this.order.paid_at || this.order.created_at;
    if (!startedAt) return { eligible: false };
    const ms = Date.now() - new Date(startedAt).getTime();
    if (ms / 86400000 > window) return { eligible: false, reason: 'window_expired' };

    const hasPending = this.refundRequests.some((r) => r.status === 'pending' && !r.order_item_id);
    if (hasPending) return { eligible: false, reason: 'pending' };

    return { eligible: true };
  }

  openRefundModal(orderItemId?: number, productName?: string) {
    app.modal.show(MpRefundRequestModal as any, {
      orderId: this.order.id,
      orderItemId,
      productName,
      onSubmitted: () => this.loadRefundRequests(this.order.id),
    });
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    });
  }

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    if (!this._loadStarted && m.route.param('id')) {
      this._loadStarted = true;
      const id = m.route.param('id');
      app.setTitle(app.translator.trans('ramon-marketplace.forum.my_orders.title') as unknown as string);
      api('GET', `/marketplace/my/orders/${id}`)
        .then((r) => {
          this.order = r.data;
          this.loadError = null;
          if (this.order?.reference) {
            app.setTitle(`Pedido ${this.order.reference}`);
          }
          this.loading = false;
          m.redraw();
        })
        .catch((err: any) => {
          const status = Number(err?.status ?? err?.xhr?.status ?? 0);
          this.loadError = status === 404 || status === 403 ? 'not_found' : 'fetch_failed';
          this.loading = false;
          m.redraw();
        });
    }
    if (this.loading)
      return (
        <div className="MpOrderDetail">
          {MpNavHelper()}
          <MpSkeleton variant="order" />
        </div>
      );
    if (!this.order) {
      const isFetchFailed = this.loadError === 'fetch_failed';
      const title = isFetchFailed
        ? (this.t('order.load_failed_title') as unknown as string) || 'Não conseguimos carregar o pedido'
        : (this.t('order.not_found') as unknown as string) || 'Pedido não encontrado.';
      const hint = isFetchFailed
        ? (this.t('order.load_failed_hint') as unknown as string) || 'Verifique sua conexão e tente recarregar a página.'
        : (this.t('order.not_found_hint') as unknown as string) || 'O pedido pode ter sido removido ou pertence a outra conta.';
      return (
        <div className="MpOrderDetail">
          {MpNavHelper()}
          <div className={'MpOrderDetail-notFound' + (isFetchFailed ? ' is-fetchFailed' : '')}>
            <i className={isFetchFailed ? 'fas fa-cloud-rain' : 'fas fa-exclamation-triangle'} />
            <p>
              <strong>{title}</strong>
            </p>
            <p className="MpOrderDetail-notFoundHint">{hint}</p>
            {isFetchFailed && (
              <button type="button" className="MpBtn MpBtn--outline" onclick={() => location.reload()}>
                <i className="fas fa-sync-alt" /> {(this.t('order.retry') as unknown as string) || 'Tentar novamente'}
              </button>
            )}
          </div>
        </div>
      );
    }
    const o = this.order;
    const paid = o.payment_status === 'paid';
    const statusCls = paid ? 'paid' : o.payment_status === 'pending' ? 'pending' : 'cancelled';

    return (
      <div className="MpOrderDetail">
        {MpNavHelper()}
        <a href={app.route('marketplace.orders')} config={m.route.link} className="MpOrderDetail-back">
          <i className="fas fa-chevron-left" /> {this.t('order.back') || 'Voltar'}
        </a>

        <header className="MpOrderDetail-hero">
          <div className="MpOrderDetail-heroMain">
            <h1>
              {this.t('order.title') || 'Pedido'} <span className="ref">#{o.reference}</span>
            </h1>
            <div className="MpOrderDetail-heroMeta">
              {o.created_at && (
                <span>
                  <i className="far fa-calendar" /> {this.formatDate(o.created_at)}
                </span>
              )}
              {o.paid_at && paid && (
                <span>
                  <i className="fas fa-check" />{' '}
                  {this.t('order.paid_on', { date: this.formatDate(o.paid_at) }) || `Pago em ${this.formatDate(o.paid_at)}`}
                </span>
              )}
            </div>
          </div>
          <div className="MpOrderDetail-heroStatus">
            <span className={`MpChip MpOrders-statusChip MpOrders-statusChip--${statusCls}`}>
              <span className="dot" />
              {this.t('my_orders.status_' + o.payment_status) || o.payment_status}
            </span>
            <div className="MpOrderDetail-total">{formatMoney(o.total)}</div>
          </div>
        </header>

        <div className="MpOrderDetail-grid">
          <main className="MpOrderDetail-main">
            <section className="MpOrderDetail-section">
              <h2>{this.t('order.items') || 'Itens do pedido'}</h2>
              <div className="MpOrderDetail-items">{o.items.map((it: OrderItem) => this.renderItem(it, paid))}</div>
            </section>

            {(o.full_name || o.address1 || o.email) && (
              <section className="MpOrderDetail-section">
                <h2>{this.t('order.billing') || 'Dados do cliente'}</h2>
                <div className="MpOrderDetail-billing">
                  {o.full_name && <strong>{o.full_name}</strong>}
                  {o.email && <div>{o.email}</div>}
                  {o.phone && <div>{o.phone}</div>}
                  {o.address1 && (
                    <div className="MpOrderDetail-address">
                      {o.address1}
                      {o.address2 ? ', ' + o.address2 : ''}
                      <br />
                      {o.city} {o.postcode && ' - ' + o.postcode}
                      <br />
                      {o.country}
                    </div>
                  )}
                </div>
              </section>
            )}
          </main>

          <aside className="MpOrderDetail-side">
            <div className="MpOrderDetail-summary">
              <h3>{this.t('checkout.summary') || 'Resumo'}</h3>
              <div className="MpOrderDetail-summary-row">
                <span>{this.t('cart.subtotal')}</span>
                <strong>{formatMoney(o.subtotal)}</strong>
              </div>
              {Number(o.shipping_cost) > 0 && (
                <div className="MpOrderDetail-summary-row">
                  <span>{this.t('cart.shipping')}</span>
                  <strong>{formatMoney(o.shipping_cost)}</strong>
                </div>
              )}
              {Number(o.discount_total) > 0 && (
                <div className="MpOrderDetail-summary-row">
                  <span>{this.t('cart.discount') || 'Desconto'}</span>
                  <strong>−{formatMoney(o.discount_total)}</strong>
                </div>
              )}
              {(() => {
                // Taxa de serviço = total − (subtotal + frete − desconto). Aparece
                // quando o repasse da taxa do Stripe é cobrado do comprador, para
                // não deixar a diferença Subtotal→Total sem explicação.
                const fee = Number(o.total) - (Number(o.subtotal) + Number(o.shipping_cost) - Number(o.discount_total || 0));
                return fee > 0.005 ? (
                  <div className="MpOrderDetail-summary-row">
                    <span>{this.t('checkout.service_fee') || 'Taxa de serviço'}</span>
                    <strong>{formatMoney(fee)}</strong>
                  </div>
                ) : null;
              })()}
              <div className="MpOrderDetail-summary-row MpOrderDetail-summary-row--total">
                <span>{this.t('cart.total')}</span>
                <strong>{formatMoney(o.total)}</strong>
              </div>
            </div>

            {this.renderRefundBlock()}
          </aside>
        </div>
      </div>
    );
  }

  renderRefundBlock() {
    if (!app.forum.attribute('marketplace_refund_requests_enabled')) return null;

    const can = this.canRequestRefund();
    const list = this.refundRequests || [];

    if (!can.eligible && list.length === 0) return null;

    return (
      <div className="MpOrderDetail-refund">
        <h3>
          <i className="fas fa-undo-alt" /> {this.t('refund_request.section_title') || 'Reembolso'}
        </h3>

        {list.length > 0 && (
          <ul className="MpOrderDetail-refundList">
            {list.map((r) => (
              <li key={r.id} className={`MpOrderDetail-refundItem MpOrderDetail-refundItem--${r.status}`}>
                <span className={`MpChip MpChip--${r.status}`}>{this.t('refund_request.status_' + r.status) || r.status}</span>
                <small>{this.formatDate(r.created_at)}</small>
                {r.admin_response && <p className="MpOrderDetail-refundResponse">{r.admin_response}</p>}
              </li>
            ))}
          </ul>
        )}

        {can.eligible && (
          <button type="button" className="MpBtn MpBtn--outline MpBtn--block" onclick={() => this.openRefundModal()}>
            <i className="fas fa-undo-alt" /> {this.t('refund_request.cta') || 'Solicitar reembolso'}
          </button>
        )}

        {!can.eligible && can.reason === 'window_expired' && list.length === 0 && (
          <p className="helpText" style={{ margin: 0 }}>
            {this.t('refund_request.window_expired') || 'O prazo para solicitar reembolso já passou.'}
          </p>
        )}
      </div>
    );
  }

  renderItem(it: OrderItem, paid: boolean) {
    const color = this.colorFor(it.product_name || 'x');
    const href = productUrl({
      id: it.product_id,
      package_name: it.package_name,
      slug: it.slug,
    });

    return (
      <div className="MpOrderDetail-item" key={it.id}>
        <a href={href} config={m.route.link} className="MpOrderDetail-item-head">
          <div className="MpOrderDetail-item-icon" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}>
            {it.product_image ? (
              <img {...mpImage(it.product_image)} alt="" loading="lazy" />
            ) : (
              <i
                className={
                  it.is_service
                    ? 'fas fa-concierge-bell'
                    : it.is_composer
                      ? 'fab fa-php'
                      : it.product_type === 'digital'
                        ? 'fas fa-cloud-download-alt'
                        : 'fas fa-box'
                }
              />
            )}
          </div>
          <div className="MpOrderDetail-item-body">
            <div className="MpOrderDetail-item-name">{it.product_name}</div>
            <div className="MpOrderDetail-item-meta">
              {it.package_name && <code>{it.package_name}</code>}
              {it.quantity > 1 && <span>× {it.quantity}</span>}
              <span>{formatMoney(it.price)}</span>
            </div>
          </div>
          <div className="MpOrderDetail-item-price">{formatMoney(it.price * it.quantity)}</div>
        </a>

        {paid && this.renderItemAction(it)}
      </div>
    );
  }

  renderItemAction(it: OrderItem) {
    if (it.is_course) {
      const href = it.course_id ? app.route('marketplace.course', { id: it.course_id }) : app.route('marketplace.my_courses');
      return (
        <div className="MpOrderDetail-item-note MpOrderDetail-item-note--course">
          <div className="MpOrderDetail-item-note-text">
            <i className="fas fa-graduation-cap" />
            <div>
              <strong>{this.t('order.note_course_title') || 'Curso liberado'}</strong>
              <small>{this.t('order.note_course_hint') || 'Acesse as aulas a qualquer momento em Meus cursos.'}</small>
            </div>
          </div>
          <a href={href} config={m.route.link} className="MpBtn MpBtn--primary MpBtn--small">
            <i className="fas fa-play" /> {this.t('order.go_course') || 'Acessar curso'}
          </a>
        </div>
      );
    }

    if (it.is_composer) {
      return (
        <div className="MpOrderDetail-item-note MpOrderDetail-item-note--composer">
          <div className="MpOrderDetail-item-note-text">
            <i className="fab fa-php" />
            <div>
              <strong>{this.t('order.note_composer_title') || 'Entregue via Composer'}</strong>
              <small>{this.t('order.note_composer_hint') || 'Este produto é instalado via composer require. Não há download ZIP direto.'}</small>
            </div>
          </div>
          <a href={app.route('marketplace.packages')} config={m.route.link} className="MpBtn MpBtn--primary MpBtn--small">
            <i className="fas fa-arrow-right" /> {this.t('order.go_packages') || 'Ver em Meus pacotes'}
          </a>
        </div>
      );
    }

    if (it.is_service) {
      const act = (this.order as any)?.activation;
      const isActivated = act?.status === 'activated';
      const hasValues = act?.values?.length > 0;

      // Ativado SEM values (admin marcou como ativado sem preencher fields):
      // mostra confirmação + a observação do admin (se houver), sem o bloco
      // de "dados de acesso". Sem isso, caía no fallback genérico ("verifique
      // seu e-mail") que confundia o cliente após a entrega.
      if (isActivated && !hasValues) {
        const notes = (act as any)?.admin_notes;
        return (
          <div className="MpOrderDetail-item-note MpOrderDetail-item-note--service MpOrderDetail-item-note--activated">
            <div className="MpOrderDetail-item-note-text">
              <i className="fas fa-check-circle" />
              <div>
                <strong>{this.t('order.activation_activated_title')}</strong>
                <small>{this.t('order.activation_activated_hint')}</small>
              </div>
            </div>
            {notes && String(notes).trim() && (
              <div className="MpActNote">
                <div className="MpActNote-head">
                  <i className="fas fa-sticky-note" />
                  <span>{this.t('order.activation_admin_note_label') || 'Observação'}</span>
                </div>
                <div className="MpActNote-body">{notes}</div>
              </div>
            )}
          </div>
        );
      }

      if (isActivated && hasValues) {
        // Mostra APENAS a observação do admin no /my/orders/{id} — os
        // values (credenciais, IPs, etc.) não devem ser exibidos aqui
        // pra evitar exposição em prints/screen-share. Cliente acessa
        // os dados completos pelo e-mail de ativação ou área protegida.
        const notes = (act as any)?.admin_notes;
        return (
          <div className="MpOrderDetail-item-note MpOrderDetail-item-note--service MpOrderDetail-item-note--activated">
            <div className="MpOrderDetail-item-note-text">
              <i className="fas fa-check-circle" />
              <div>
                <strong>{this.t('order.activation_activated_title')}</strong>
                <small>{this.t('order.activation_activated_hint')}</small>
              </div>
            </div>
            {notes && String(notes).trim() && (
              <div className="MpActNote">
                <div className="MpActNote-head">
                  <i className="fas fa-sticky-note" />
                  <span>{this.t('order.activation_admin_note_label') || 'Observação'}</span>
                </div>
                <div className="MpActNote-body">{notes}</div>
              </div>
            )}
          </div>
        );
      }

      if (act && !isActivated) {
        // Se for ativação MANUAL, deixa explícito no card que precisa
        // de intervenção do admin — sem isso o cliente fica achando
        // que algo falhou e abre ticket de suporte sem necessidade.
        if (it.manual_activation) {
          return (
            <div className="MpOrderDetail-item-note MpOrderDetail-item-note--service MpOrderDetail-item-note--manual">
              <div className="MpOrderDetail-item-note-text">
                <i className="fas fa-bolt" />
                <div>
                  <strong>
                    {this.t('order.activation_manual_pending_title', { name: it.product_name }) ||
                      `Ativação manual de "${it.product_name}" em andamento`}
                  </strong>
                  <small>
                    {this.t('order.activation_manual_pending_hint') ||
                      'Este serviço é ativado manualmente pela nossa equipe. Você receberá um e-mail com os dados de acesso assim que estiver pronto.'}
                  </small>
                </div>
              </div>
            </div>
          );
        }

        return (
          <div className="MpOrderDetail-item-note MpOrderDetail-item-note--service">
            <div className="MpOrderDetail-item-note-text">
              <i className="fas fa-clock" />
              <div>
                <strong>{this.t('order.activation_pending_title')}</strong>
                <small>{this.t('order.activation_pending_hint')}</small>
              </div>
            </div>
          </div>
        );
      }

      // Sem activation criada ainda, mas o produto exige ativação manual:
      // mostra a mesma mensagem (provedor pode estar processando o webhook
      // ou o cron de criação da activation). Cliente vê o mesmo aviso.
      if (!act && it.manual_activation) {
        return (
          <div className="MpOrderDetail-item-note MpOrderDetail-item-note--service MpOrderDetail-item-note--manual">
            <div className="MpOrderDetail-item-note-text">
              <i className="fas fa-bolt" />
              <div>
                <strong>
                  {this.t('order.activation_manual_pending_title', { name: it.product_name }) ||
                    `Ativação manual de "${it.product_name}" em andamento`}
                </strong>
                <small>
                  {this.t('order.activation_manual_pending_hint') ||
                    'Este serviço é ativado manualmente pela nossa equipe. Você receberá um e-mail com os dados de acesso assim que estiver pronto.'}
                </small>
              </div>
            </div>
          </div>
        );
      }

      return (
        <div className="MpOrderDetail-item-note MpOrderDetail-item-note--service">
          <div className="MpOrderDetail-item-note-text">
            <i className="fas fa-concierge-bell" />
            <div>
              <strong>{this.t('order.note_service_title')}</strong>
              <small>{this.t('order.note_service_hint')}</small>
            </div>
          </div>
        </div>
      );
    }

    if (it.can_download) {
      const isPool = !!it.is_pool;
      return (
        <div className="MpOrderDetail-item-note MpOrderDetail-item-note--download">
          <div className="MpOrderDetail-item-note-text">
            <i className={isPool ? 'fas fa-ticket-alt' : 'fas fa-cloud-download-alt'} />
            <div>
              <strong>
                {isPool ? this.t('order.note_ticket_title') || 'Ingresso disponível' : this.t('order.note_download_title') || 'Download disponível'}
              </strong>
              <small>
                {isPool
                  ? this.t('order.ticket_unlimited') || 'Acesso ilimitado via QR + link único'
                  : (it.download_count ?? 0) +
                    '/' +
                    (it.download_limit === 0 ? '∞' : (it.download_limit ?? 0)) +
                    ' ' +
                    (this.t('order.downloads_used') || 'downloads usados')}
              </small>
            </div>
          </div>
          {isPool ? (
            <a
              className="MpBtn MpBtn--info MpBtn--small"
              href={app.forum.attribute('baseUrl') + '/my/ticket/' + it.id}
              onclick={(e: MouseEvent) => {
                e.preventDefault();
                m.route.set('/my/ticket/' + it.id);
              }}
            >
              <i className="fas fa-ticket-alt" /> {this.t('order.view_ticket') || 'Abrir ingresso'}
            </a>
          ) : (
            <a
              className="MpBtn MpBtn--info MpBtn--small"
              href={app.forum.attribute('apiUrl') + '/marketplace/download/' + it.id}
              target="_blank"
              rel="noopener"
            >
              <i className="fas fa-download" /> {this.t('order.download') || 'Baixar'}
            </a>
          )}
        </div>
      );
    }

    if (it.product_type === 'digital') {
      return (
        <div className="MpOrderDetail-item-note MpOrderDetail-item-note--disabled">
          <div className="MpOrderDetail-item-note-text">
            <i className="fas fa-ban" />
            <div>
              <strong>{this.t('order.download_unavailable') || 'Download indisponível'}</strong>
              <small>{this.t('order.download_limit_reached') || 'Limite de downloads atingido.'}</small>
            </div>
          </div>
        </div>
      );
    }

    return null;
  }
}
