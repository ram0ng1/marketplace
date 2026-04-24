import app from 'flarum/forum/app';
import { extend } from 'flarum/common/extend';
import HeaderSecondary from 'flarum/forum/components/HeaderSecondary';
import SessionDropdown from 'flarum/forum/components/SessionDropdown';
import LinkButton from 'flarum/common/components/LinkButton';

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
import CartDropdown from './components/CartDropdown';
import { cartStore } from '../common/utils/cartStore';

app.initializers.add('ramon-marketplace', () => {
  // Register routes
  app.routes['marketplace.shop'] = { path: '/shop', component: ShopPage };
  app.routes['marketplace.shop.category'] = { path: '/shop/category/:slug', component: ShopPage };
  app.routes['marketplace.product'] = { path: '/product/:id', component: ProductPage };
  app.routes['marketplace.cart'] = { path: '/cart', component: CartPage };
  app.routes['marketplace.checkout'] = { path: '/checkout', component: CheckoutPage };
  app.routes['marketplace.checkout.success'] = { path: '/checkout/success/:id', component: CheckoutSuccessPage };
  app.routes['marketplace.orders'] = { path: '/my/orders', component: MyOrdersPage };
  app.routes['marketplace.order.detail'] = { path: '/my/orders/:id', component: OrderDetailPage };
  app.routes['marketplace.downloads'] = { path: '/my/downloads', component: DownloadsPage };
  app.routes['marketplace.packages'] = { path: '/my/packages', component: PackagesPage };
  app.routes['marketplace.subscriptions'] = { path: '/my/subscriptions', component: MySubscriptionsPage };

  // Header: Shop link + Cart dropdown (next to notifications)
  extend(HeaderSecondary.prototype, 'items', function (items) {
    items.add(
      'marketplace-shop',
      <LinkButton href={app.route('marketplace.shop')} icon="fas fa-store" className="Button Button--link">
        {app.translator.trans('ramon-marketplace.forum.nav.shop')}
      </LinkButton>,
      95
    );
    // Cart goes with priority just above notifications (which is 10)
    // so it sits right next to the notifications/messages icons.
    items.add('marketplace-cart', <CartDropdown />, 15);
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
