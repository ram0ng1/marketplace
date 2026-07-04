import app from 'flarum/forum/app';
import Component from 'flarum/common/Component';
import { api } from '../../common/utils/api';

declare const m: any;

type Totals = {
  gross: number;
  net: number;
  commission: number;
  units: number;
  orders: number;
  customers: number;
  products: number;
};
type TopProduct = { product_id: number; product_name: string; qty: number; revenue: number };
type Stats = { totals: Totals; top_products: TopProduct[] };

/**
 * Painel de analytics de vendas do próprio vendedor, embutido em "Minha Loja":
 * faturamento bruto/líquido, comissão, pedidos, itens e clientes + top produtos,
 * com botão de export CSV. Os números vêm escopados por seller_id do backend.
 */
export default class SellerAnalytics extends Component {
  loading = true;
  stats: Stats | null = null;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.analytics.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/my/seller-stats');
      this.stats = r.data ?? null;
    } catch {
      this.stats = null;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  money(v: number) {
    const currency = (app.forum.attribute('marketplace_currency') as string) || 'BRL';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(v || 0);
  }

  view() {
    if (this.loading) {
      return (
        <section className="MpStore-analytics">
          <i className="fas fa-circle-notch fa-spin" /> {this.t('loading')}
        </section>
      );
    }
    if (!this.stats) return null;

    const t = this.stats.totals;
    return (
      <section className="MpStore-analytics">
        <h3>{this.t('title')}</h3>
        <div className="MpStore-analyticsGrid">
          {this.card(this.t('gross'), this.money(t.gross))}
          {this.card(this.t('net'), this.money(t.net))}
          {this.card(this.t('commission'), this.money(t.commission))}
          {this.card(this.t('orders'), String(t.orders))}
          {this.card(this.t('units'), String(t.units))}
          {this.card(this.t('customers'), String(t.customers))}
        </div>

        {this.stats.top_products.length > 0 && (
          <div className="MpStore-analyticsTop">
            <h4>{this.t('top_products')}</h4>
            <table className="MarketplaceAdmin-table">
              <tbody>
                {this.stats.top_products.map((p) => (
                  <tr key={p.product_id}>
                    <td>{p.product_name}</td>
                    <td>{this.t('units_n', { n: p.qty })}</td>
                    <td>{this.money(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="MpStore-analyticsExport">
          <a className="Button" href={app.forum.attribute('apiUrl') + '/marketplace/my/sales-export'}>
            <i className="fas fa-file-csv" /> {this.t('export_csv')}
          </a>
        </div>
      </section>
    );
  }

  card(label: any, value: string) {
    return (
      <div className="MpStore-analyticsCard">
        <span className="MpStore-analyticsValue">{value}</span>
        <span className="MpStore-analyticsLabel">{label}</span>
      </div>
    );
  }
}
