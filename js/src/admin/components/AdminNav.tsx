import app from 'flarum/admin/app';
import Component from 'flarum/common/Component';
import type Mithril from 'mithril';

import { hiddenAdminTabs } from '../hiddenTabs';

type Item = { tab: string; icon: string; key: string };
type Group = { title: string; items: Item[] };

/**
 * Painel lateral do admin do Marketplace. Substitui o `.App-nav` do Flarum
 * quando a página da extensão está montada (ver o takeover em
 * MarketplaceAdminPage + shell.less): as abas viram seções nomeadas
 * (Visão geral · Catálogo · Vendas · Vendedores · Sistema), numa sidebar
 * vertical no lugar da barra horizontal antiga. Recursos desligados nas
 * Configurações somem daqui (hiddenAdminTabs) — mesmo kill-switch da API.
 *
 * A busca (acento-insensível, sobre rótulo + palavras-chave) filtra as seções
 * em tempo real; cada seção mostra a contagem de itens e o ativo recebe
 * `aria-current="page"` — organização inspirada no painel admin do tema Canela.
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

/** Minúsculo + sem acentos, para a busca casar "codigo" com "código". */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export interface AdminNavAttrs {
  current: string;
  /** Chamado ao navegar (fecha o drawer no mobile). */
  onNavigate?: () => void;
  /** Nó extra no rodapé da sidebar (ex.: o toggle de tema). */
  trailing?: Mithril.Children;
}

export default class AdminNav extends Component<AdminNavAttrs> {
  private query = '';

  private t(k: string): string {
    return app.translator.trans('ramon-marketplace.admin.nav.' + k) as unknown as string;
  }

  private go(href: string) {
    return (e: MouseEvent) => {
      e.preventDefault();
      m.route.set(href);
      this.attrs.onNavigate?.();
    };
  }

  view(): Mithril.Children {
    const current = this.attrs.current;
    const base = app.route('extension', { id: 'ramon-marketplace' });
    const hrefFor = (tab: string) => (tab === 'dashboard' ? base : base + '?tab=' + tab);

    // Recursos desligados nas Configurações somem do nav (o tab vira dashboard
    // em MarketplaceAdminPage, e a API responde 404 em paralelo).
    const hidden = hiddenAdminTabs();
    const needle = normalize(this.query.trim());
    const searching = needle.length > 0;

    const matches = (it: Item) => {
      if (!searching) return true;
      const haystack = normalize([this.t(it.key), it.tab.replace(/-/g, ' ')].join(' '));
      return haystack.indexOf(needle) !== -1;
    };

    const groups = GROUPS.map((g) => ({
      title: g.title,
      items: g.items.filter((it) => !hidden.has(it.tab) && matches(it)),
    })).filter((g) => g.items.length > 0);

    const link = (it: Item) => {
      const active = current === it.tab;
      return (
        <a
          key={it.tab}
          className={'MpAdminSidebar-link' + (active ? ' active' : '')}
          href={hrefFor(it.tab)}
          title={this.t(it.key)}
          aria-current={active ? 'page' : undefined}
          onclick={this.go(hrefFor(it.tab))}
        >
          <i className={'MpAdminSidebar-icon ' + it.icon} aria-hidden="true" />
          <span className="MpAdminSidebar-label">{this.t(it.key)}</span>
        </a>
      );
    };

    return (
      <aside className="MpAdminSidebar">
        <a className="MpAdminSidebar-brand" href={base} onclick={this.go(base)}>
          {brandMark()}
          <span className="MpAdminSidebar-brandText">{this.t('brand')}</span>
        </a>

        <div className="MpAdminSidebar-search">
          <i className="fas fa-magnifying-glass" aria-hidden="true" />
          <input
            type="search"
            className="MpAdminSidebar-searchInput"
            value={this.query}
            placeholder={this.t('search_placeholder') || 'Buscar...'}
            aria-label={this.t('search_placeholder') || 'Buscar...'}
            oninput={(e: InputEvent) => {
              this.query = (e.target as HTMLInputElement).value;
            }}
          />
          {!!this.query && (
            <button
              type="button"
              className="MpAdminSidebar-searchClear"
              aria-label={this.t('search_clear') || 'Limpar'}
              onclick={() => {
                this.query = '';
              }}
            >
              <i className="fas fa-xmark" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav className="MpAdminSidebar-nav" aria-label={this.t('brand')}>
          {groups.length === 0 ? (
            <p className="MpAdminSidebar-empty">{this.t('search_empty') || 'Nada encontrado.'}</p>
          ) : (
            groups.map((g) => (
              <div className="MpAdminSidebar-group" key={g.title}>
                <div className="MpAdminSidebar-groupTitle">
                  <span>{this.t('group_' + g.title)}</span>
                  <span className="MpAdminSidebar-groupCount">{g.items.length}</span>
                </div>
                {g.items.map(link)}
              </div>
            ))
          )}
        </nav>

        <div className="MpAdminSidebar-foot">
          <a className="MpAdminSidebar-back" href={app.route('dashboard')} onclick={this.go(app.route('dashboard'))}>
            <i className="fas fa-arrow-left" aria-hidden="true" />
            <span>{this.t('back_to_flarum')}</span>
          </a>
          {this.attrs.trailing}
        </div>
      </aside>
    );
  }
}
