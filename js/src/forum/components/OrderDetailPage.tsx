import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';

export default class OrderDetailPage extends Page {
  order: any = null;
  loading = true;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplaceOrderDetailPage';
    const id = m.route.param('id');
    api('GET', `/marketplace/my/orders/${id}`).then((r) => {
      this.order = r.data;
      this.loading = false;
      m.redraw();
    });
  }

  t(k: string) { return app.translator.trans('ramon-marketplace.forum.' + k); }

  view() {
    if (this.loading) return <div className="container"><LoadingIndicator /></div>;
    if (!this.order) return <div className="container"><p>Not found</p></div>;
    const o = this.order;

    return (
      <div className="container MarketplaceOrderDetail">
        <a href={app.route('marketplace.orders')} config={m.route.link} className="MarketplaceOrderDetail-back">
          <i className="fas fa-chevron-left" /> {this.t('order.back') || 'Voltar para pedidos'}
        </a>
        <div className="MarketplaceOrderDetail-head">
          <h1>
            {this.t('order.title')} <span style={{ color: 'var(--mp-muted)' }}>#{o.reference}</span>
          </h1>
          <div className="MarketplaceOrderDetail-status">
            <span className={`MarketplaceBadge MarketplaceBadge--${o.status.toLowerCase()}`}>{o.status}</span>
            <span className={`MarketplaceBadge MarketplaceBadge--${o.payment_status}`}>{o.payment_status}</span>
          </div>
        </div>

        <div className="MarketplaceOrderDetail-body">
          <div className="MarketplaceOrderDetail-sections">
            <section className="MarketplaceOrderDetail-section">
              <h3><i className="fas fa-box" /> {this.t('order.items')}</h3>
              <ul className="MarketplaceOrderDetail-items">
                {o.items.map((it: any) => (
                  <li key={it.id}>
                    <div className="img">
                      {it.product_image ? (
                        <img src={`/assets/marketplace/${it.product_image}`} alt="" />
                      ) : (
                        <i className={`fas ${it.product_type === 'digital' ? 'fa-cloud-download-alt' : 'fa-box'}`} />
                      )}
                    </div>
                    <div className="name">
                      {it.product_name}
                      <small>× {it.quantity} · {formatMoney(it.price)}</small>
                    </div>
                    <div className="price">{formatMoney(it.price * it.quantity)}</div>
                    <div className="act">
                      {it.can_download && (
                        <a
                          className="Button Button--primary Button--sm"
                          href={app.forum.attribute('apiUrl') + '/marketplace/download/' + it.id}
                          target="_blank"
                        >
                          <i className="fas fa-download" /> {this.t('order.download')}
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="MarketplaceOrderDetail-section">
              <h3><i className="fas fa-user" /> {this.t('order.billing')}</h3>
              <div className="MarketplaceOrderDetail-address">
                <strong>{o.full_name}</strong>
                {o.email}<br />
                {o.phone && <span>{o.phone}<br /></span>}
                {o.address1 && (
                  <span>
                    {o.address1}{o.address2 ? ', ' + o.address2 : ''}<br />
                    {o.city} {o.postcode}<br />
                    {o.country}
                  </span>
                )}
              </div>
            </section>
          </div>

          <aside className="MarketplaceOrderDetail-sideCard">
            <h3>{this.t('checkout.summary')}</h3>
            <div>
              <span>{this.t('cart.subtotal')}</span>
              <strong>{formatMoney(o.subtotal)}</strong>
            </div>
            <div>
              <span>{this.t('cart.shipping')}</span>
              <strong>
                {Number(o.shipping_cost) === 0
                  ? <span style={{ color: 'var(--mp-success)' }}>{this.t('cart.free') || 'Grátis'}</span>
                  : formatMoney(o.shipping_cost)}
              </strong>
            </div>
            <div className="total">
              <span>{this.t('cart.total')}</span>
              <strong>{formatMoney(o.total)}</strong>
            </div>
          </aside>
        </div>
      </div>
    );
  }
}
