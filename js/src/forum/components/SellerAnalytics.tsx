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
    // Preload server-side (Content PreloadSellerStats) → números no 1º paint,
    // sem o spinner. Popula ANTES do load async, que apenas refresca.
    this.applyPreload();
    this.load();
  }

  /**
   * Lê os analytics embutidos no boot (app.data.marketplaceSellerStats) de forma
   * SÍNCRONA, antes do 1º render. Presente → o painel já pinta os valores reais e
   * pula o spinner. Ausente (fallback / navegação SPA) → segue só com o load async.
   */
  private applyPreload() {
    try {
      const pre = (app as any).data?.marketplaceSellerStats;
      if (pre && typeof pre === 'object' && pre.totals) {
        this.stats = pre as Stats;
        this.loading = false;
      }
    } catch {}
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.analytics.' + k, vars);
  }

  async load() {
    // Com preload já temos números — NÃO voltar ao spinner (evita o flash):
    // mantemos os valores e refrescamos em silêncio. Sem preload, mostra o loading.
    this.loading = !this.stats;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/my/seller-stats');
      this.stats = r.data ?? null;
    } catch {
      // Preserva o que veio do preload em caso de erro de refresh; só zera se
      // não tínhamos nada (mantém a UX de "sem analytics" original).
      if (!this.stats) this.stats = null;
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
