import app from 'flarum/admin/app';
import { hiddenAdminTabs } from '../hiddenTabs';

type Item = { tab: string; icon: string; key: string };
type Group = { title: string; items: Item[] };

/**
 * Painel lateral do admin do Marketplace. Substitui o `.App-nav` do Flarum
 * quando a página da extensão está montada (ver o takeover em
 * MarketplaceAdminPage + shell.less): 19 abas viram 5 seções nomeadas
 * (Visão geral · Catálogo · Vendas · Vendedores · Sistema), numa sidebar
 * vertical no lugar da barra horizontal antiga. Recursos desligados nas
 * Configurações somem daqui (hiddenAdminTabs) — mesmo kill-switch da API.
 */
/**
 * Selo da marca: usa o ícone da própria extensão (composer.json →
 * `extra.flarum-extension.icon`), que o Flarum entrega no payload do admin já
 * como data URI em `icon.backgroundImage`, com as cores configuradas. O objeto
 * inteiro vira `style` (mesmo padrão do ExtensionPage do core). Sem ícone
 * declarado, cai no monograma antigo.
 */
function brandMark() {
  const icon = (app.data as any)?.extensions?.['ramon-marketplace']?.icon;

  if (icon?.backgroundImage) {
    return <span className="MpAdminSidebar-brandMark MpAdminSidebar-brandMark--icon" style={icon} />;
  }

  return <span className="MpAdminSidebar-brandMark">M</span>;
}

const GROUPS: Group[] = [
  { title: 'overview', items: [{ tab: 'dashboard', icon: 'fas fa-chart-line', key: 'dashboard' }] },
  {
    title: 'catalog',
    items: [
      { tab: 'products', icon: 'fas fa-box', key: 'products' },
      { tab: 'packages', icon: 'fab fa-php', key: 'packages' },
      { tab: 'courses', icon: 'fas fa-graduation-cap', key: 'courses' },
      { tab: 'books', icon: 'fas fa-book', key: 'books' },
    ],
  },
  {
    title: 'sales',
    items: [
      { tab: 'orders', icon: 'fas fa-shopping-bag', key: 'orders' },
      { tab: 'subscriptions', icon: 'fas fa-sync-alt', key: 'subscriptions' },
      { tab: 'plans', icon: 'fas fa-layer-group', key: 'plans' },
      { tab: 'coupons', icon: 'fas fa-ticket-alt', key: 'coupons' },
      { tab: 'gift-cards', icon: 'fas fa-gift', key: 'gift_cards' },
      { tab: 'collections', icon: 'fas fa-table-cells-large', key: 'collections' },
      { tab: 'bundles', icon: 'fas fa-boxes', key: 'bundles' },
      { tab: 'manual-activations', icon: 'fas fa-bolt', key: 'manual_activations' },
    ],
  },
  {
    title: 'sellers',
    items: [
      { tab: 'sellers', icon: 'fas fa-store', key: 'sellers' },
      { tab: 'seller-reviews', icon: 'fas fa-star', key: 'seller_reviews' },
      { tab: 'payouts', icon: 'fas fa-money-bill-wave', key: 'payouts' },
    ],
  },
  {
    title: 'system',
    items: [
      { tab: 'customers', icon: 'fas fa-users', key: 'customers' },
      { tab: 'product-reports', icon: 'fas fa-flag', key: 'product_reports' },
      { tab: 'settings', icon: 'fas fa-cog', key: 'settings' },
    ],
  },
];

export interface SidebarOpts {
  /** Nó extra no rodapé da sidebar (o toggle de tema). */
  trailing?: any;
  /** Chamado ao navegar (fecha o drawer no mobile). */
  onNavigate?: () => void;
}

export default function AdminNav(current: string, opts: SidebarOpts = {}) {
  const base = app.route('extension', { id: 'ramon-marketplace' });
  const hrefFor = (tab: string) => (tab === 'dashboard' ? base : base + '?tab=' + tab);
  const t = (k: string) => app.translator.trans('ramon-marketplace.admin.nav.' + k);

  const nav = (href: string) => (e: MouseEvent) => {
    e.preventDefault();
    m.route.set(href);
    opts.onNavigate?.();
  };

  // Recursos desligados nas Configurações somem do nav (o tab vira dashboard
  // em MarketplaceAdminPage, e a API responde 404 em paralelo).
  const hidden = hiddenAdminTabs();
  const groups = GROUPS.map((g) => ({ title: g.title, items: g.items.filter((it) => !hidden.has(it.tab)) })).filter((g) => g.items.length > 0);

  const link = (it: Item) => (
    <a
      key={it.tab}
      className={'MpAdminSidebar-link' + (current === it.tab ? ' active' : '')}
      href={hrefFor(it.tab)}
      title={t(it.key) as unknown as string}
      onclick={nav(hrefFor(it.tab))}
    >
      <i className={'MpAdminSidebar-icon ' + it.icon} />
      <span className="MpAdminSidebar-label">{t(it.key)}</span>
    </a>
  );

  return (
    <aside className="MpAdminSidebar">
      <a className="MpAdminSidebar-brand" href={base} onclick={nav(base)}>
        {brandMark()}
        <span className="MpAdminSidebar-brandText">{t('brand')}</span>
      </a>

      <nav className="MpAdminSidebar-nav">
        {groups.map((g) => (
          <div className="MpAdminSidebar-group" key={g.title}>
            <div className="MpAdminSidebar-groupTitle">{t('group_' + g.title)}</div>
            {g.items.map(link)}
          </div>
        ))}
      </nav>

      <div className="MpAdminSidebar-foot">
        <a className="MpAdminSidebar-back" href={app.route('dashboard')} onclick={nav(app.route('dashboard'))}>
          <i className="fas fa-arrow-left" />
          <span>{app.translator.trans('ramon-marketplace.admin.nav.back_to_flarum')}</span>
        </a>
        {opts.trailing}
      </div>
    </aside>
  );
}
