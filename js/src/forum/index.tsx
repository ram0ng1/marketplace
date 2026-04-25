import app from 'flarum/forum/app';
import { extend } from 'flarum/common/extend';
import SessionDropdown from 'flarum/forum/components/SessionDropdown';
import IndexSidebar from 'flarum/forum/components/IndexSidebar';
import LinkButton from 'flarum/common/components/LinkButton';
import Dropdown from 'flarum/common/components/Dropdown';

import ShopPage from './components/ShopPage';
import ProductPage from './components/ProductPage';
import CartPage from './components/CartPage';
import CheckoutPage from './components/CheckoutPage';
import CheckoutSuccessPage from './components/CheckoutSuccessPage';
import MyOrdersPage from './components/MyOrdersPage';
import OrderDetailPage from './components/OrderDetailPage';
import DownloadsPage from './components/DownloadsPage';
import PackagesPage from './components/PackagesPage';
import MySubscriptionsPage from './components/MySubscriptionsPage';
import { cartStore } from '../common/utils/cartStore';
import { cartPulse } from '../common/utils/cartPulse';

app.initializers.add('ramon-marketplace', () => {
  // Shop path é configurável no admin (Settings → URL da loja).
  // Serializado via `marketplace_shop_path` no forum JSON.
  // Sempre com fallback defensivo para '/shop' — qualquer valor vazio/inválido
  // cai no default pra não quebrar a navegação.
  let shopPath = '/shop';
  try {
    const raw = app.forum.attribute('marketplace_shop_path');
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed !== '' && trimmed !== '/') {
        shopPath = trimmed.startsWith('/') ? trimmed : '/' + trimmed;
      }
    }
  } catch {
    shopPath = '/shop';
  }

  // Register routes — somente o path configurado; sem legacy.
  app.routes['marketplace.shop']          = { path: shopPath,                     component: ShopPage };
  app.routes['marketplace.shop.category'] = { path: shopPath + '/category/:slug', component: ShopPage };
  app.routes['marketplace.extension'] = { path: '/extension/:vendor/:name', component: ProductPage };
  app.routes['marketplace.item']      = { path: '/item/:slug',              component: ProductPage };
  // Legacy — redireciona para URL canônica (/extension ou /item)
  app.routes['marketplace.product']   = { path: '/product/:id',             component: ProductPage };
  app.routes['marketplace.cart'] = { path: '/cart', component: CartPage };
  app.routes['marketplace.checkout'] = { path: '/checkout', component: CheckoutPage };
  app.routes['marketplace.checkout.success'] = { path: '/checkout/success/:id', component: CheckoutSuccessPage };
  app.routes['marketplace.orders'] = { path: '/my/orders', component: MyOrdersPage };
  app.routes['marketplace.order.detail'] = { path: '/my/orders/:id', component: OrderDetailPage };
  app.routes['marketplace.downloads'] = { path: '/my/downloads', component: DownloadsPage };
  app.routes['marketplace.packages'] = { path: '/my/packages', component: PackagesPage };
  app.routes['marketplace.subscriptions'] = { path: '/my/subscriptions', component: MySubscriptionsPage };

  // ── Sidebar / IndexSidebar nav (acessível em mobile e Avocado nav) ──
  // Registramos UM ÚNICO item principal no IndexSidebar: um Dropdown chamado
  // "Marketplace" cujos sub-itens abrem em submenu. Assim a sidebar/AvocadoNav
  // não fica poluído com 5 entradas, e mobile mantém acesso a tudo.
  extend(IndexSidebar.prototype, 'navItems', function (items) {
    const subItems: any[] = [
      <LinkButton href={app.route('marketplace.shop')} icon="fas fa-store">
        {app.translator.trans('ramon-marketplace.forum.nav.shop')}
      </LinkButton>,
    ];

    if (app.session.user) {
      subItems.push(
        <LinkButton href={app.route('marketplace.cart')} icon="fas fa-shopping-cart" {...cartPulse()}>
          {app.translator.trans('ramon-marketplace.forum.nav.cart') || 'Carrinho'}
        </LinkButton>,
        <LinkButton href={app.route('marketplace.orders')} icon="fas fa-receipt">
          {app.translator.trans('ramon-marketplace.forum.nav.my_orders')}
        </LinkButton>,
        <LinkButton href={app.route('marketplace.downloads')} icon="fas fa-download">
          {app.translator.trans('ramon-marketplace.forum.nav.my_downloads')}
        </LinkButton>,
        <LinkButton href={app.route('marketplace.packages')} icon="fab fa-php">
          {app.translator.trans('ramon-marketplace.forum.nav.my_packages')}
        </LinkButton>,
        <LinkButton href={app.route('marketplace.subscriptions')} icon="fas fa-sync-alt">
          {app.translator.trans('ramon-marketplace.forum.nav.my_subscriptions')}
        </LinkButton>
      );
    }

    items.add(
      'marketplace',
      <Dropdown
        className="MpNavDropdown"
        buttonClassName="Button hasIcon"
        icon="fas fa-store"
        label={app.translator.trans('ramon-marketplace.forum.nav.marketplace') || 'Marketplace'}
      >
        {subItems}
      </Dropdown>,
      75
    );
  });

  // Session dropdown: My Orders + Downloads
  extend(SessionDropdown.prototype, 'items', function (items) {
    if (!app.session.user) return;
    items.add(
      'marketplace-orders',
      <LinkButton href={app.route('marketplace.orders')} icon="fas fa-box">
        {app.translator.trans('ramon-marketplace.forum.nav.my_orders')}
      </LinkButton>,
      85
    );
    items.add(
      'marketplace-downloads',
      <LinkButton href={app.route('marketplace.downloads')} icon="fas fa-download">
        {app.translator.trans('ramon-marketplace.forum.nav.my_downloads')}
      </LinkButton>,
      84
    );
    items.add(
      'marketplace-packages',
      <LinkButton href={app.route('marketplace.packages')} icon="fab fa-php">
        {app.translator.trans('ramon-marketplace.forum.nav.my_packages')}
      </LinkButton>,
      83
    );
    items.add(
      'marketplace-subscriptions',
      <LinkButton href={app.route('marketplace.subscriptions')} icon="fas fa-sync-alt">
        {app.translator.trans('ramon-marketplace.forum.nav.my_subscriptions')}
      </LinkButton>,
      82
    );
  });

  cartStore.load().catch(() => void 0);
});
