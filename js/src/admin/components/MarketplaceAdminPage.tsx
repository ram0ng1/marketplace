import app from 'flarum/admin/app';
import ExtensionPage from 'flarum/admin/components/ExtensionPage';
import extractText from 'flarum/common/utils/extractText';

import AdminNav from './AdminNav';
import { hiddenAdminTabs } from '../hiddenTabs';
import DashboardView from './views/DashboardView';
import ProductsView from './views/ProductsView';
import PoolView from './views/PoolView';
import CategoriesView from './views/CategoriesView';
import CoursesView from './views/CoursesView';
import BooksView from './views/BooksView';
import SellersView from './views/SellersView';
import SellerReviewsView from './views/SellerReviewsView';
import PayoutsView from './views/PayoutsView';
import PlansView from './views/PlansView';
import OrdersView from './views/OrdersView';
import OrderDetailView from './views/OrderDetailView';
import ManualActivationsView from './views/ManualActivationsView';
import SubscriptionsView from './views/SubscriptionsView';
import PackagesView from './views/PackagesView';
import LicensesView from './views/LicensesView';
import CustomersView from './views/CustomersView';
import ProductReportsView from './views/ProductReportsView';
import CollectionsView from './views/CollectionsView';
import CouponsView from './views/CouponsView';
import GiftCardsView from './views/GiftCardsView';
import BundlesView from './views/BundlesView';
import SettingsView from './views/SettingsView';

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
        child = <ProductsView page={this} />;
        break;
      case 'pool':
        child = <ProductsView page={this} />;
        break;
      case 'packages':
        child = <PackagesView page={this} />;
        break;
      case 'licenses':
        child = <PackagesView page={this} />;
        break;
      case 'categories':
        child = <ProductsView page={this} />;
        break;
      case 'orders':
        child = m.route.param('order') ? <OrderDetailView page={this} orderId={Number(m.route.param('order'))} /> : <OrdersView page={this} />;
        break;
      case 'manual-activations':
        child = <ManualActivationsView page={this} />;
        break;
      case 'subscriptions':
        child = <SubscriptionsView page={this} />;
        break;
      case 'plans':
        child = <PlansView page={this} />;
        break;
      case 'customers':
        child = <CustomersView page={this} />;
        break;
      case 'product-reports':
        child = <ProductReportsView page={this} />;
        break;
      case 'collections':
        child = <CollectionsView page={this} />;
        break;
      case 'coupons':
        child = <CouponsView page={this} />;
        break;
      case 'gift-cards':
        child = <GiftCardsView page={this} />;
        break;
      case 'bundles':
        child = <BundlesView page={this} />;
        break;
      case 'courses':
        child = <CoursesView page={this} />;
        break;
      case 'books':
        child = <BooksView page={this} />;
        break;
      case 'sellers':
        child = <SellersView page={this} />;
        break;
      case 'seller-reviews':
        child = <SellerReviewsView page={this} />;
        break;
      case 'payouts':
        child = <PayoutsView page={this} />;
        break;
      case 'settings':
        child = <SettingsView page={this} />;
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
        {AdminNav(tab, { onNavigate: () => this.toggleNav(false) })}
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
