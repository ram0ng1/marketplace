import app from 'flarum/admin/app';
import { hiddenAdminTabs } from '../hiddenTabs';

type NavItem = [string, string, string];

/**
 * Nav do painel: as abas agrupadas por área (Catálogo · Vendas · Marketplace ·
 * Pessoas/Sistema) com divisórias, para 14 itens não virarem uma fileira
 * confusa. As cores/dark vêm dos tokens --sc-* (corrigidos no dark.less).
 */
const GROUPS: NavItem[][] = [
  [['dashboard', 'fas fa-chart-line', 'dashboard']],
  [
    ['products', 'fas fa-box', 'products'],
    ['packages', 'fab fa-php', 'packages'],
    ['courses', 'fas fa-graduation-cap', 'courses'],
    ['books', 'fas fa-book', 'books'],
  ],
  [
    ['orders', 'fas fa-shopping-bag', 'orders'],
    ['subscriptions', 'fas fa-sync-alt', 'subscriptions'],
    ['plans', 'fas fa-layer-group', 'plans'],
    ['coupons', 'fas fa-ticket-alt', 'coupons'],
    ['gift-cards', 'fas fa-gift', 'gift_cards'],
    ['collections', 'fas fa-layer-group', 'collections'],
    ['bundles', 'fas fa-boxes', 'bundles'],
    ['manual-activations', 'fas fa-bolt', 'manual_activations'],
  ],
  [
    ['sellers', 'fas fa-store', 'sellers'],
    ['seller-reviews', 'fas fa-star', 'seller_reviews'],
    ['payouts', 'fas fa-money-bill-wave', 'payouts'],
  ],
  [
    ['customers', 'fas fa-users', 'customers'],
    ['product-reports', 'fas fa-flag', 'product_reports'],
    ['settings', 'fas fa-cog', 'settings'],
  ],
];

export default function AdminNav(current: string, trailing?: any) {
  const base = app.route('extension', { id: 'ramon-marketplace' });
  const hrefFor = (tab: string) => (tab === 'dashboard' ? base : base + '?tab=' + tab);

  const link = ([tab, icon, key]: NavItem) => (
    <a
      key={tab}
      className={'MarketplaceAdminNav-link ' + (current === tab ? 'active' : '')}
      href={hrefFor(tab)}
      title={app.translator.trans('ramon-marketplace.admin.nav.' + key) as unknown as string}
      onclick={(e: MouseEvent) => {
        e.preventDefault();
        m.route.set(hrefFor(tab));
      }}
    >
      <i className={icon} />
      <span>{app.translator.trans('ramon-marketplace.admin.nav.' + key)}</span>
    </a>
  );

  // Recursos desligados nas Configurações somem do nav (vendedores, cursos,
  // livros, planos, composer). Os tabs viram dashboard em MarketplaceAdminPage.
  const hidden = hiddenAdminTabs();
  const groups = GROUPS.map((g) => g.filter(([tab]) => !hidden.has(tab))).filter((g) => g.length > 0);

  // Array PLANO com todos os vnodes keyed (links + divisórias) — Mithril exige
  // que num fragmento ou todos tenham key ou nenhum tenha.
  const children: any[] = [];
  groups.forEach((group, i) => {
    if (i > 0) {
      children.push(<span key={'div' + i} className="MarketplaceAdminNav-divider" />);
    }
    group.forEach((item) => children.push(link(item)));
  });

  return (
    <nav className="MarketplaceAdminNav">
      <div className="MarketplaceAdminNav-links">{children}</div>
      {trailing && <div className="MarketplaceAdminNav-trailing">{trailing}</div>}
    </nav>
  );
}
