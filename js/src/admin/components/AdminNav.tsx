import app from 'flarum/admin/app';

export default function AdminNav(current: string, trailing?: any) {
  const links: Array<[string, string, string]> = [
    ['dashboard', 'fas fa-chart-line', 'dashboard'],
    ['products', 'fas fa-box', 'products'],
    ['packages', 'fab fa-php', 'packages'],
    ['orders', 'fas fa-shopping-bag', 'orders'],
    ['manual-activations', 'fas fa-bolt', 'manual_activations'],
    ['subscriptions', 'fas fa-sync-alt', 'subscriptions'],
    ['coupons', 'fas fa-ticket-alt', 'coupons'],
    ['bundles', 'fas fa-boxes', 'bundles'],
    ['courses', 'fas fa-graduation-cap', 'courses'],
    ['customers', 'fas fa-users', 'customers'],
    ['settings', 'fas fa-cog', 'settings'],
  ];

  const base = app.route('extension', { id: 'ramon-marketplace' });
  const hrefFor = (tab: string) => (tab === 'dashboard' ? base : base + '?tab=' + tab);

  return (
    <nav className="MarketplaceAdminNav">
      <div className="MarketplaceAdminNav-links">
        {links.map(([tab, icon, key]) => (
          <a
            key={tab}
            className={'MarketplaceAdminNav-link ' + (current === tab ? 'active' : '')}
            href={hrefFor(tab)}
            onclick={(e: MouseEvent) => {
              e.preventDefault();
              m.route.set(hrefFor(tab));
            }}
          >
            <i className={icon} />
            <span>{app.translator.trans('ramon-marketplace.admin.nav.' + key)}</span>
          </a>
        ))}
      </div>
      {trailing && <div className="MarketplaceAdminNav-trailing">{trailing}</div>}
    </nav>
  );
}
