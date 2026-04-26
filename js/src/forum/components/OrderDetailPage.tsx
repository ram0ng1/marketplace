import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type OrderItem = {
  id: number;
  product_id: number;
  product_name: string;
  product_type?: 'physical' | 'digital' | 'service';
  product_image?: string | null;
  package_name?: string | null;
  slug?: string | null;
  is_composer?: boolean;
  is_service?: boolean;
  quantity: number;
  price: number;
  download_count?: number;
  download_limit?: number;
  can_download?: boolean;
};

export default class OrderDetailPage extends Page {
  order: any = null;
  loading = true;

  private _loadStarted = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpOrderDetail-body';
    if (!loginGuard()) return;
    this._loadStarted = true;
    const id = m.route.param('id');
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.orders.title')));
    api('GET', `/marketplace/my/orders/${id}`).then((r) => {
      this.order = r.data;
      if (this.order?.reference) {
        app.setTitle(extractText(app.translator.trans(
          'ramon-marketplace.forum.order.title_with_ref',
          { reference: this.order.reference }
        )) || `Pedido ${this.order.reference}`);
      }
      this.loading = false;
      m.redraw();
    }).catch(() => { this.loading = false; m.redraw(); });
  }

  t(k: string, vars?: any) { return app.translator.trans('ramon-marketplace.forum.' + k, vars); }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'short', year: 'numeric',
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
      app.setTitle(app.translator.trans('ramon-marketplace.forum.orders.title') as string);
      api('GET', `/marketplace/my/orders/${id}`).then((r) => {
        this.order = r.data;
        if (this.order?.reference) {
          app.setTitle(`Pedido ${this.order.reference}`);
        }
        this.loading = false;
        m.redraw();
      }).catch(() => { this.loading = false; m.redraw(); });
    }
    if (this.loading) return <div className="MpOrderDetail">{MpNavHelper()}<LoadingIndicator /></div>;
    if (!this.order) {
      return (
        <div className="MpOrderDetail">
          {MpNavHelper()}
          <div className="MpOrderDetail-notFound">
            <i className="fas fa-exclamation-triangle" />
            <p>{this.t('order.not_found') || 'Pedido não encontrado.'}</p>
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
        <a
          href={app.route('marketplace.orders')}
          config={m.route.link}
          className="MpOrderDetail-back"
        >
          <i className="fas fa-chevron-left" /> {this.t('order.back') || 'Voltar'}
        </a>

        <header className="MpOrderDetail-hero">
          <div className="MpOrderDetail-heroMain">
            <h1>
              {this.t('order.title') || 'Pedido'}{' '}
              <span className="ref">#{o.reference}</span>
            </h1>
            <div className="MpOrderDetail-heroMeta">
              {o.created_at && (
                <span><i className="far fa-calendar" /> {this.formatDate(o.created_at)}</span>
              )}
              {o.paid_at && paid && (
                <span><i className="fas fa-check" /> {this.t('order.paid_on', { date: this.formatDate(o.paid_at) }) || `Pago em ${this.formatDate(o.paid_at)}`}</span>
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
              <div className="MpOrderDetail-items">
                {o.items.map((it: OrderItem) => this.renderItem(it, paid))}
              </div>
            </section>

            {(o.full_name || o.address1 || o.email) && (
              <section className="MpOrderDetail-section">
                <h2>{this.t('order.billing') || 'Dados do cliente'}</h2>
                <div className="MpOrderDetail-billing">
                  {o.full_name && <strong>{o.full_name}</strong>}
                  {o.email   && <div>{o.email}</div>}
                  {o.phone   && <div>{o.phone}</div>}
                  {o.address1 && (
                    <div className="MpOrderDetail-address">
                      {o.address1}{o.address2 ? ', ' + o.address2 : ''}<br />
                      {o.city} {o.postcode && ' — ' + o.postcode}<br />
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
              <div className="MpOrderDetail-summary-row MpOrderDetail-summary-row--total">
                <span>{this.t('cart.total')}</span>
                <strong>{formatMoney(o.total)}</strong>
              </div>
            </div>
          </aside>
        </div>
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
        <a
          href={href}
          config={m.route.link}
          className="MpOrderDetail-item-head"
        >
          <div
            className="MpOrderDetail-item-icon"
            style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}
          >
            {it.product_image
              ? <img src={`/assets/marketplace/${it.product_image}`} alt="" />
              : <i className={
                it.is_service ? 'fas fa-concierge-bell'
                : it.is_composer ? 'fab fa-php'
                : it.product_type === 'digital' ? 'fas fa-cloud-download-alt'
                : 'fas fa-box'
              } />}
          </div>
          <div className="MpOrderDetail-item-body">
            <div className="MpOrderDetail-item-name">{it.product_name}</div>
            <div className="MpOrderDetail-item-meta">
              {it.package_name && <code>{it.package_name}</code>}
              {it.quantity > 1 && <span>× {it.quantity}</span>}
              <span>{formatMoney(it.price)}</span>
            </div>
          </div>
          <div className="MpOrderDetail-item-price">
            {formatMoney(it.price * it.quantity)}
          </div>
        </a>

        {paid && this.renderItemAction(it)}
      </div>
    );
  }

  renderItemAction(it: OrderItem) {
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
          <a
            href={app.route('marketplace.packages')}
            config={m.route.link}
            className="MpBtn MpBtn--primary MpBtn--small"
          >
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
              <i className="fas fa-check-circle" style={{ color: 'var(--mp-success, #22c55e)' }} />
              <div>
                <strong>{this.t('order.activation_activated_title')}</strong>
                <small>{this.t('order.activation_activated_hint')}</small>
              </div>
            </div>
            {notes && String(notes).trim() && (
              <div className="MpOrderDetail-activation-values">
                <div className="MpOrderDetail-activation-value">
                  <span className="MpOrderDetail-activation-value-label">
                    {this.t('order.activation_admin_note_label') || 'Observação:'}
                  </span>
                  <span className="MpOrderDetail-activation-value-text" style={{ whiteSpace: 'pre-wrap' }}>
                    {notes}
                  </span>
                </div>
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
              <i className="fas fa-check-circle" style={{ color: 'var(--mp-success, #22c55e)' }} />
              <div>
                <strong>{this.t('order.activation_activated_title')}</strong>
                <small>{this.t('order.activation_activated_hint')}</small>
              </div>
            </div>
            {notes && String(notes).trim() && (
              <div className="MpOrderDetail-activation-values">
                <div className="MpOrderDetail-activation-value">
                  <span className="MpOrderDetail-activation-value-label">
                    {this.t('order.activation_admin_note_label') || 'Observação:'}
                  </span>
                  <span className="MpOrderDetail-activation-value-text" style={{ whiteSpace: 'pre-wrap' }}>
                    {notes}
                  </span>
                </div>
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
                    {this.t('order.activation_manual_pending_title', { name: it.product_name })
                     || `Ativação manual de "${it.product_name}" em andamento`}
                  </strong>
                  <small>
                    {this.t('order.activation_manual_pending_hint')
                     || 'Este serviço é ativado manualmente pela nossa equipe. Você receberá um e-mail com os dados de acesso assim que estiver pronto.'}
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
                  {this.t('order.activation_manual_pending_title', { name: it.product_name })
                   || `Ativação manual de "${it.product_name}" em andamento`}
                </strong>
                <small>
                  {this.t('order.activation_manual_pending_hint')
                   || 'Este serviço é ativado manualmente pela nossa equipe. Você receberá um e-mail com os dados de acesso assim que estiver pronto.'}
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
                {isPool
                  ? (this.t('order.note_ticket_title') || 'Ingresso disponível')
                  : (this.t('order.note_download_title') || 'Download disponível')}
              </strong>
              <small>
                {isPool
                  ? (this.t('order.ticket_unlimited') || 'Acesso ilimitado via QR + link único')
                  : ((it.download_count ?? 0) + '/' + (it.download_limit === 0 ? '∞' : (it.download_limit ?? 0)) + ' ' + (this.t('order.downloads_used') || 'downloads usados'))}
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
