import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

type OrderItem = {
  id: number;
  product_id: number;
  product_name: string;
  product_type?: 'physical' | 'digital' | 'service';
  product_image?: string | null;
  package_name?: string | null;
  slug?: string | null;
  quantity: number;
  price: number;
};

type Order = {
  id: number;
  reference: string;
  status: string;
  payment_status: string;
  payment_method?: string;
  currency: string;
  total: number;
  created_at: string;
  items_count: number;
  items: OrderItem[];
};

export default class MyOrdersPage extends Page {
  orders: Order[] = [];
  loading = true;
  search = '';
  filter: 'all' | 'paid' | 'pending' | 'cancelled' = 'all';
  private _loadStarted = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpOrders-body';
    // Usa my_orders.title (consistente com o resto da página via this.t()).
    // A chave `orders.title` não existe sob ramon-marketplace.forum — só
    // sob admin, causando fallback pro forum title ("Avocado").
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.my_orders.title')));
    if (!loginGuard()) return;
    // Marca ANTES de carregar: sem isso o gate de `view()` dispara um 2º
    // load idêntico no 1º render (dois requests para a mesma tela). O gate
    // continua servindo ao caso que ele existe para: usuário que loga no
    // modal e precisa carregar a página depois.
    this._loadStarted = true;
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await apiPreload('orders', '/marketplace/my/orders');
      this.orders = r.data ?? [];
    } catch {
      this.orders = [];
    }
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.my_orders.' + k, vars);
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

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  iconFor(it: OrderItem): string {
    if (it.product_type === 'service') return 'fas fa-concierge-bell';
    if (it.package_name) return 'fab fa-php';
    if (it.product_type === 'digital') return 'fas fa-cloud-download-alt';
    return 'fas fa-box';
  }

  filtered(): Order[] {
    let list = this.orders;
    if (this.filter === 'paid') list = list.filter((o) => o.payment_status === 'paid');
    if (this.filter === 'pending') list = list.filter((o) => o.payment_status === 'pending');
    if (this.filter === 'cancelled')
      list = list.filter((o) => o.status === 'cancelled' || o.payment_status === 'cancelled' || o.payment_status === 'refunded');
    const q = this.search.trim().toLowerCase();
    if (q) {
      list = list.filter((o) => o.reference.toLowerCase().includes(q) || o.items.some((it) => (it.product_name || '').toLowerCase().includes(q)));
    }
    return list;
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filtered();
    return (
      <div className="MpOrders">
        {MpNavHelper()}
        <header className="MpOrders-header">
          <div className="MpOrders-headerTitle">
            <h1>{this.t('title')}</h1>
            <span className="MpOrders-count">
              {this.orders.length} {this.t('orders_count') || 'pedidos'}
            </span>
          </div>
        </header>

        <section className="MpOrders-section">
          <div className="MpOrders-toolbar">
            <div className="MpOrders-searchWrap">
              <i className="fas fa-search" />
              <input
                type="text"
                placeholder={(this.t('search_placeholder') as unknown as string) || 'Buscar por produto ou referência...'}
                value={this.search}
                oninput={(e: InputEvent) => {
                  this.search = (e.target as HTMLInputElement).value;
                  m.redraw();
                }}
              />
            </div>
            <div className="MpOrders-filters">
              {[
                { k: 'all', label: this.t('filter_all') || 'Todos' },
                { k: 'paid', label: this.t('filter_paid') || 'Pagos' },
                { k: 'pending', label: this.t('filter_pending') || 'Pendentes' },
                { k: 'cancelled', label: this.t('filter_cancelled') || 'Cancelados' },
              ].map((f) => (
                <button
                  type="button"
                  key={f.k}
                  className={`MpOrders-filter ${this.filter === f.k ? 'is-active' : ''}`}
                  onclick={() => {
                    this.filter = f.k as any;
                    m.redraw();
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary MpOrders-shopBtn">
              <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
            </a>
          </div>

          {this.loading ? (
            this.renderSkeleton()
          ) : list.length === 0 ? (
            this.renderEmpty()
          ) : (
            <div className="MpOrders-list">{list.map((o) => this.renderCard(o))}</div>
          )}
        </section>
      </div>
    );
  }

  renderCard(o: Order) {
    const paid = o.payment_status === 'paid';
    const pending = o.payment_status === 'pending';
    const cancelled = o.status === 'cancelled' || o.payment_status === 'cancelled' || o.payment_status === 'refunded';
    const statusCls = paid ? 'paid' : pending ? 'pending' : cancelled ? 'cancelled' : 'pending';

    return (
      <div className="MpOrders-card" key={o.id}>
        {/* Head: referência + data + status + total */}
        <div className="MpOrders-cardHead">
          <div className="MpOrders-cardHead-left">
            <div className="MpOrders-cardRef">
              <i className="fas fa-receipt" /> {o.reference}
            </div>
            <div className="MpOrders-cardDate">
              <i className="far fa-calendar" /> {this.formatDate(o.created_at || (o as any).paid_at || (o as any).updated_at)}
            </div>
          </div>
          <div className="MpOrders-cardHead-right">
            {o.payment_method === 'grant' && (
              <span
                className="MarketplaceBadge MarketplaceBadge--private"
                title={(this.t('grant_hint') as unknown as string) || 'Acesso de cortesia'}
              >
                <i className="fas fa-gift" /> {this.t('grant_label') || 'Cortesia'}
              </span>
            )}
            <span className={`MpChip MpOrders-statusChip MpOrders-statusChip--${statusCls}`}>
              <span className="dot" />
              {this.t('status_' + o.payment_status) || o.payment_status}
            </span>
            <div className="MpOrders-cardTotal">{formatMoney(o.total)}</div>
          </div>
        </div>

        {/* Produtos do pedido (linkados individualmente) */}
        <div className="MpOrders-items">{o.items.map((it) => this.renderItem(it))}</div>

        <div className="MpOrders-cardFoot">
          <span className="MpOrders-cardFoot-meta">
            {o.items_count} {o.items_count === 1 ? this.t('items_singular') || 'item' : this.t('items_plural') || 'itens'}
          </span>
          <a href={app.route('marketplace.order.detail', { id: o.id })} config={m.route.link} className="MpOrders-cardFoot-link">
            {this.t('view_details') || 'Ver detalhes'} <i className="fas fa-chevron-right" />
          </a>
        </div>
      </div>
    );
  }

  renderItem(it: OrderItem) {
    const color = this.colorFor(it.product_name || 'x');
    const href = productUrl({
      id: it.product_id,
      package_name: it.package_name,
      slug: it.slug,
    });
    return (
      <a href={href} config={m.route.link} className="MpOrders-item" key={it.id}>
        <div className="MpOrders-itemIcon" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}>
          {it.product_image ? <img {...mpImage(it.product_image)} alt="" loading="lazy" /> : <i className={this.iconFor(it)} />}
        </div>
        <div className="MpOrders-itemBody">
          <div className="MpOrders-itemName">{it.product_name}</div>
          <div className="MpOrders-itemMeta">
            {it.package_name && <code>{it.package_name}</code>}
            {it.quantity > 1 && <span>× {it.quantity}</span>}
            {it.product_type === 'service' && (
              <span className="MpChip MpChip--ot">
                <i className="fas fa-concierge-bell" /> {this.t('type_service') || 'Serviço'}
              </span>
            )}
          </div>
        </div>
        <div className="MpOrders-itemPrice">{formatMoney(it.price * it.quantity)}</div>
      </a>
    );
  }

  renderEmpty() {
    return (
      <div className="MpOrders-empty">
        <i className="fas fa-receipt" />
        <p>{this.t('empty')}</p>
        <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
          <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
        </a>
      </div>
    );
  }

  /** Espelha o .MpOrders-card real: head (ref/data | status/total), itens, rodapé. */
  renderSkeleton() {
    return (
      <div className="MpOrders-list MpSkel-mirror" aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={String(i)} className="MpOrders-card">
            <div className="MpOrders-cardHead">
              <div className="MpOrders-cardHead-left">
                <div className="MpSkel MpSkel--line MpSkel--tx-md" />
                <div className="MpSkel MpSkel--line MpSkel--tx-sm" />
              </div>
              <div className="MpOrders-cardHead-right">
                <div className="MpSkel MpSkel--chip MpSkel--chip-md" />
                <div className="MpSkel MpSkel--amount" />
              </div>
            </div>
            <div className="MpOrders-items">
              {[0, 1].map((j) => (
                <div key={String(j)} className="MpOrders-item">
                  <div className="MpSkel MpSkel--cardIcon" />
                  <div className="MpSkel MpSkel--line MpSkel--tx-lg" />
                  <div className="MpSkel MpSkel--amount MpSkel--pushRight" />
                </div>
              ))}
            </div>
            <div className="MpOrders-cardFoot">
              <div className="MpSkel MpSkel--line MpSkel--tx-sm" />
              <div className="MpSkel MpSkel--line MpSkel--tx-sm" />
            </div>
          </div>
        ))}
      </div>
    );
  }
}
