import app from 'flarum/admin/app';
import ExtensionPage from 'flarum/admin/components/ExtensionPage';
import extractText from 'flarum/common/utils/extractText';

import AdminNav from './AdminNav';
import LazyView from './LazyView';
import { hiddenAdminTabs } from '../hiddenTabs';
import DashboardView from './views/DashboardView';
const ProductsView = () => import('./views/ProductsView');
const CoursesView = () => import('./views/CoursesView');
const BooksView = () => import('./views/BooksView');
const SellersView = () => import('./views/SellersView');
const SellerReviewsView = () => import('./views/SellerReviewsView');
const PayoutsView = () => import('./views/PayoutsView');
const PlansView = () => import('./views/PlansView');
const OrdersView = () => import('./views/OrdersView');
const OrderDetailView = () => import('./views/OrderDetailView');
const ManualActivationsView = () => import('./views/ManualActivationsView');
const SubscriptionsView = () => import('./views/SubscriptionsView');
const PackagesView = () => import('./views/PackagesView');
const CustomersView = () => import('./views/CustomersView');
const ProductReportsView = () => import('./views/ProductReportsView');
const CollectionsView = () => import('./views/CollectionsView');
const CouponsView = () => import('./views/CouponsView');
const GiftCardsView = () => import('./views/GiftCardsView');
const BundlesView = () => import('./views/BundlesView');
const SettingsView = () => import('./views/SettingsView');

const THEME_STORAGE_KEY = 'marketplace_admin_theme';
const THEME_BODY_CLASS = 'MarketplaceAdmin--dark';
// Enquanto a página da extensão está montada, o body ganha esta classe. O
// shell.less a usa para esconder o `.App-nav` do Flarum e zerar o offset —
// nossa sidebar assume o lugar do painel lateral do core.
const TAKEOVER_BODY_CLASS = 'MarketplaceAdmin--takeover';

function applyTheme(theme: 'dark' | 'light'): void {
  if (theme === 'dark') {
    document.body.classList.add(THEME_BODY_CLASS);
  } else {
    document.body.classList.remove(THEME_BODY_CLASS);
  }
}

function readStoredTheme(): 'dark' | 'light' {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function writeStoredTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* storage disabled */
  }
}

export default class MarketplaceAdminPage extends ExtensionPage {
  theme: 'dark' | 'light' = 'light';
  navOpen = false; // drawer da sidebar no mobile

  oninit(vnode: any) {
    super.oninit(vnode);
    this.theme = readStoredTheme();
    applyTheme(this.theme);
    document.body.classList.add(TAKEOVER_BODY_CLASS);
  }

  onremove(vnode: any) {
    super.onremove?.(vnode);
    applyTheme('light');
    document.body.classList.remove(TAKEOVER_BODY_CLASS);
  }

  toggleNav(open?: boolean): void {
    this.navOpen = open === undefined ? !this.navOpen : open;
  }

  toggleTheme(): void {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    applyTheme(this.theme);
    writeStoredTheme(this.theme);
  }

  renderThemeToggle() {
    const next = this.theme === 'dark' ? 'light' : 'dark';
    const title = app.translator.trans('ramon-marketplace.admin.theme.switch_to_' + next);
    return (
      <button
        type="button"
        className="MarketplaceAdmin-themeToggle"
        title={title as unknown as string}
        aria-label={title as unknown as string}
        onclick={() => this.toggleTheme()}
      >
        <i className={this.theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon'} />
      </button>
    );
  }

  content() {
    let tab = (m.route.param('tab') as string) || 'dashboard';

    // Recurso desligado nas Configurações: acesso direto via ?tab cai no
    // dashboard (o nav já esconde a aba). Mesma ideia do kill-switch de
    // vendedores, agora geral (cursos, livros, planos, composer).
    if (hiddenAdminTabs().has(tab)) {
      tab = 'dashboard';
    }

    let child;
    switch (tab) {
      case 'products':
        child = <LazyView load={ProductsView} props={{ page: this }} />;
        break;
      case 'pool':
        child = <LazyView load={ProductsView} props={{ page: this }} />;
        break;
      case 'packages':
        child = <LazyView load={PackagesView} props={{ page: this }} />;
        break;
      case 'licenses':
        child = <LazyView load={PackagesView} props={{ page: this }} />;
        break;
      case 'categories':
        child = <LazyView load={ProductsView} props={{ page: this }} />;
        break;
      case 'orders':
        child = m.route.param('order') ? (
          <LazyView load={OrderDetailView} props={{ page: this, orderId: Number(m.route.param('order')) }} />
        ) : (
          <LazyView load={OrdersView} props={{ page: this }} />
        );
        break;
      case 'manual-activations':
        child = <LazyView load={ManualActivationsView} props={{ page: this }} />;
        break;
      case 'subscriptions':
        child = <LazyView load={SubscriptionsView} props={{ page: this }} />;
        break;
      case 'plans':
        child = <LazyView load={PlansView} props={{ page: this }} />;
        break;
      case 'customers':
        child = <LazyView load={CustomersView} props={{ page: this }} />;
        break;
      case 'product-reports':
        child = <LazyView load={ProductReportsView} props={{ page: this }} />;
        break;
      case 'collections':
        child = <LazyView load={CollectionsView} props={{ page: this }} />;
        break;
      case 'coupons':
        child = <LazyView load={CouponsView} props={{ page: this }} />;
        break;
      case 'gift-cards':
        child = <LazyView load={GiftCardsView} props={{ page: this }} />;
        break;
      case 'bundles':
        child = <LazyView load={BundlesView} props={{ page: this }} />;
        break;
      case 'courses':
        child = <LazyView load={CoursesView} props={{ page: this }} />;
        break;
      case 'books':
        child = <LazyView load={BooksView} props={{ page: this }} />;
        break;
      case 'sellers':
        child = <LazyView load={SellersView} props={{ page: this }} />;
        break;
      case 'seller-reviews':
        child = <LazyView load={SellerReviewsView} props={{ page: this }} />;
        break;
      case 'payouts':
        child = <LazyView load={PayoutsView} props={{ page: this }} />;
        break;
      case 'settings':
        child = <LazyView load={SettingsView} props={{ page: this }} />;
        break;
      default:
        child = <DashboardView page={this} />;
    }

    // Breadcrumb: "Marketplace › <aba>". A chave de locale é o tab com '-'→'_'
    // (gift-cards→gift_cards, manual-activations→manual_activations, etc.).
    const crumb = app.translator.trans('ramon-marketplace.admin.nav.' + tab.replace(/-/g, '_'));

    return (
      <div className={'MarketplaceAdmin MarketplaceAdminPage MpAdminShell' + (this.navOpen ? ' is-navOpen' : '')}>
        <div className="MpAdminShell-scrim" onclick={() => this.toggleNav(false)} />
        <AdminNav current={tab} onNavigate={() => this.toggleNav(false)} />
        <div className="MpAdminMain">
          <header className="MpAdminTopbar">
            <button
              type="button"
              className="MpAdminTopbar-burger"
              aria-label={extractText(app.translator.trans('ramon-marketplace.admin.nav.menu'))}
              onclick={() => this.toggleNav()}
            >
              <i className="fas fa-bars" />
            </button>
            <div className="MpAdminTopbar-crumb">
              <span>{app.translator.trans('ramon-marketplace.admin.nav.brand')}</span>
              <i className="fas fa-chevron-right" />
              <b>{crumb}</b>
            </div>
            <div className="MpAdminTopbar-tools">{this.renderThemeToggle()}</div>
          </header>
          <div className="MarketplaceAdmin-body">{child}</div>
        </div>
      </div>
    );
  }
}
