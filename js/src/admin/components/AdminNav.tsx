import app from 'flarum/admin/app';

type NavItem = [string, string, string];

/**
 * Nav do painel: barra lateral (app-style) com as abas agrupadas por área e
 * rótulo de seção — Catálogo · Vendas · Vendedores · Sistema. Substitui a
 * fileira horizontal de 14 pílulas (confusa e "grossa") por uma hierarquia
 * vertical clara. As cores vêm dos tokens --mp-* (dark via dark.less). Em
 * telas estreitas o mp-admin.less transforma a lateral numa barra rolável.
 */
const GROUPS: { label: string | null; items: NavItem[] }[] = [
  { label: null, items: [['dashboard', 'fas fa-gauge-high', 'dashboard']] },
  {
    label: 'catalog',
    items: [
      ['products', 'fas fa-box', 'products'],
      ['packages', 'fab fa-php', 'packages'],
      ['courses', 'fas fa-graduation-cap', 'courses'],
      ['books', 'fas fa-book', 'books'],
    ],
  },
  {
    label: 'sales',
    items: [
      ['orders', 'fas fa-shopping-bag', 'orders'],
      ['subscriptions', 'fas fa-sync-alt', 'subscriptions'],
      ['plans', 'fas fa-layer-group', 'plans'],
      ['coupons', 'fas fa-ticket-alt', 'coupons'],
      ['bundles', 'fas fa-boxes', 'bundles'],
      ['manual-activations', 'fas fa-bolt', 'manual_activations'],
    ],
  },
  {
    label: 'sellers',
    items: [
      ['sellers', 'fas fa-store', 'sellers'],
      ['seller-reviews', 'fas fa-star', 'seller_reviews'],
      ['payouts', 'fas fa-money-bill-wave', 'payouts'],
    ],
  },
  {
    label: 'system',
    items: [
      ['customers', 'fas fa-users', 'customers'],
      ['settings', 'fas fa-cog', 'settings'],
    ],
  },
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

  // Kill-switch do multivendedor: sem a feature, a seção de vendedores some.
  const sellersEnabled = app.data.settings?.['marketplace.sellers_enabled'] === '1';
  const sellerTabs = ['sellers', 'seller-reviews', 'payouts'];
  const groups = GROUPS.map((g) => ({
    ...g,
    items: sellersEnabled ? g.items : g.items.filter(([tab]) => !sellerTabs.includes(tab)),
  })).filter((g) => g.items.length > 0);

  return (
    <aside className="MarketplaceAdmin-sidebar">
      <div className="MarketplaceAdmin-brand">
        <i className="fas fa-store" />
        <span>{app.translator.trans('ramon-marketplace.admin.brand')}</span>
      </div>
      <nav className="MarketplaceAdminNav">
        {groups.map((g, i) => (
          <div className="MarketplaceAdminNav-group" key={'g' + i}>
            {g.label ? (
              <div className="MarketplaceAdminNav-groupLabel" key={'lbl' + i}>
                {app.translator.trans('ramon-marketplace.admin.nav_group.' + g.label)}
              </div>
            ) : null}
            {g.items.map(link)}
          </div>
        ))}
      </nav>
      {trailing && <div className="MarketplaceAdmin-sidebarFoot">{trailing}</div>}
    </aside>
  );
}
