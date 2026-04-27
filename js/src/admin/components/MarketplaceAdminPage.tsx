import app from 'flarum/admin/app';
import ExtensionPage from 'flarum/admin/components/ExtensionPage';

import AdminNav from './AdminNav';
import DashboardView from './views/DashboardView';
import ProductsView from './views/ProductsView';
import PoolView from './views/PoolView';
import CategoriesView from './views/CategoriesView';
import OrdersView from './views/OrdersView';
import OrderDetailView from './views/OrderDetailView';
import ManualActivationsView from './views/ManualActivationsView';
import SubscriptionsView from './views/SubscriptionsView';
import PackagesView from './views/PackagesView';
import LicensesView from './views/LicensesView';
import CustomersView from './views/CustomersView';
import CouponsView from './views/CouponsView';
import BundlesView from './views/BundlesView';
import SettingsView from './views/SettingsView';

export default class MarketplaceAdminPage extends ExtensionPage {
  content() {
    const tab = (m.route.param('tab') as string) || 'dashboard';

    let child;
    switch (tab) {
      case 'products':
        child = <ProductsView page={this} />;
        break;
      case 'pool':
        // Compat: URL antiga; agora "Pool" é sub-tab dentro de Produtos.
        child = <ProductsView page={this} />;
        break;
      case 'packages':
        child = <PackagesView page={this} />;
        break;
      case 'licenses':
        // Compat: URL antiga; agora "Licenças" é sub-tab dentro de Packages.
        // Renderiza o PackagesView que via querystring sub=licenses ativa
        // a aba correta. Não usa redirect HTTP — apenas swap interno.
        child = <PackagesView page={this} />;
        break;
      case 'categories':
        // Compat: URL antiga; agora "Categorias" é sub-tab dentro de Produtos.
        child = <ProductsView page={this} />;
        break;
      case 'orders':
        child = m.route.param('order')
          ? <OrderDetailView page={this} orderId={Number(m.route.param('order'))} />
          : <OrdersView page={this} />;
        break;
      case 'manual-activations':
        child = <ManualActivationsView page={this} />;
        break;
      case 'subscriptions':
        child = <SubscriptionsView page={this} />;
        break;
      case 'customers':
        child = <CustomersView page={this} />;
        break;
      case 'coupons':
        child = <CouponsView page={this} />;
        break;
      case 'bundles':
        child = <BundlesView page={this} />;
        break;
      case 'settings':
        child = <SettingsView page={this} />;
        break;
      default:
        child = <DashboardView page={this} />;
    }

    return (
      <div className="MarketplaceAdmin">
        {AdminNav(tab)}
        <div className="MarketplaceAdmin-body">{child}</div>
      </div>
    );
  }
}
