import app from 'flarum/admin/app';

export default function AdminNav(current: string) {
  const links: Array<[string, string, string]> = [
    ['dashboard',  'fas fa-chart-line',    'dashboard'],
    ['products',   'fas fa-box',           'products'],
    ['pool',       'fas fa-ticket-alt',    'pool'],
    ['packages',   'fab fa-php',           'packages'],
    ['licenses',   'fas fa-key',           'licenses'],
    ['categories', 'fas fa-tags',          'categories'],
    ['orders',     'fas fa-shopping-bag',  'orders'],
    ['manual-activations', 'fas fa-bolt',  'manual_activations'],
    ['subscriptions', 'fas fa-sync-alt',   'subscriptions'],
    ['coupons',    'fas fa-ticket-alt',    'coupons'],
    ['bundles',    'fas fa-boxes',         'bundles'],
    ['customers',  'fas fa-users',         'customers'],
    ['settings',   'fas fa-cog',           'settings'],
  ];

  const base = app.route('extension', { id: 'ramon-marketplace' });
  const hrefFor = (tab: string) => (tab === 'dashboard' ? base : base + '?tab=' + tab);

  return (
    <nav className="MarketplaceAdminNav">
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
    </nav>
  );
}
