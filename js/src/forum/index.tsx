import app from 'flarum/forum/app';
import { extend } from 'flarum/common/extend';
import HeaderSecondary from 'flarum/forum/components/HeaderSecondary';
import SessionDropdown from 'flarum/forum/components/SessionDropdown';
import IndexSidebar from 'flarum/forum/components/IndexSidebar';
import LinkButton from 'flarum/common/components/LinkButton';
import MpHoverNavItem from './components/MpHoverNavItem';
import CartDropdown from './components/CartDropdown';

import ShopPage from './components/ShopPage';
import ProductPage from './components/ProductPage';
import CartPage from './components/CartPage';
import CheckoutPage from './components/CheckoutPage';
import CheckoutSuccessPage from './components/CheckoutSuccessPage';
import MyOrdersPage from './components/MyOrdersPage';
import BundlePage from './components/BundlePage';
import OrderDetailPage from './components/OrderDetailPage';
import DownloadsPage from './components/DownloadsPage';
import PackagesPage from './components/PackagesPage';
import MySubscriptionsPage from './components/MySubscriptionsPage';
import MyMarketplacePage from './components/MyMarketplacePage';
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
  app.routes['marketplace.account'] = { path: '/my/marketplace', component: MyMarketplacePage };
  app.routes['marketplace.bundle']  = { path: '/bundle/:slug',   component: BundlePage };

  // ── Helpers: construção dos items do marketplace ────────────────────
  // Filosofia: poluir ao mínimo a nav principal. "Loja" é link direto
  // sempre visível; "Minha conta" agrupa todos os meus-* via hover menu
  // (visualmente idêntico a um LinkButton). O hub unificado vive em
  // /my/marketplace — é o destino do clique no "Minha conta".
  const t = (k: string) => app.translator.trans('ramon-marketplace.forum.nav.' + k);

  // Shop é o único pill visível no nav; para usuários logados ele se
  // transforma em um MpHoverNavItem com submenu (Dashboard, Carrinho,
  // Pedidos, Downloads, Pacotes, Assinaturas). Guest vê só o link puro.
  const shopNavItem = () => {
    if (!app.session.user) {
      return (
        <LinkButton href={app.route('marketplace.shop')} icon="fas fa-store">
          {t('shop')}
        </LinkButton>
      );
    }
    return (
      <MpHoverNavItem
        href={app.route('marketplace.shop')}
        icon="fas fa-store"
        label={t('shop')}
        subItems={[
          // Marketplace (hub) sempre primeiro — atalho rápido para a
          // página resumo do usuário (/my/marketplace).
          { href: app.route('marketplace.account'),       icon: 'fas fa-th-large',        label: t('dashboard') || 'Marketplace' },
          { href: app.route('marketplace.shop'),          icon: 'fas fa-store',           label: t('shop') },
          { href: app.route('marketplace.cart'),          icon: 'fas fa-shopping-cart',   label: t('cart') || 'Carrinho', onclick: cartPulse().onclick },
          { href: app.route('marketplace.orders'),        icon: 'fas fa-receipt',         label: t('my_orders') },
          { href: app.route('marketplace.downloads'),     icon: 'fas fa-download',        label: t('my_downloads') },
          { href: app.route('marketplace.packages'),      icon: 'fab fa-php',             label: t('my_packages') },
          { href: app.route('marketplace.subscriptions'), icon: 'fas fa-sync-alt',        label: t('my_subscriptions') },
        ]}
      />
    );
  };

  // IndexSidebar — registramos exatamente UM item por viewport:
  //   - desktop: pill "Loja" (MpHoverNavItem com submenu hover)
  //   - mobile : LinkButton "Dashboard" → /my/marketplace
  // Cada um aparece só no seu viewport via CSS (mp-design.less). O
  // SelectDropdown mobile mostra "Dashboard" como rótulo quando o
  // usuário está em qualquer rota marketplace — propositalmente sem
  // refletir cada subpágina, pra manter a gaveta limpa.
  extend(IndexSidebar.prototype, 'navItems', function (items) {
    items.add('marketplace-shop', shopNavItem(), 75);
    if (app.session.user) {
      items.add(
        'marketplace-dashboard-mobile',
        <LinkButton
          className="MpNav-mobileItem"
          href={app.route('marketplace.account')}
          icon="fas fa-th-large"
        >
          {t('dashboard') || 'Marketplace'}
        </LinkButton>,
        74
      );
    }
  });

  // SessionDropdown (menu do avatar): UM ÚNICO link "Dashboard" pro hub
  // marketplace. O usuário viu sumir e pediu pra restaurar — sem isso,
  // ele não consegue chegar à área dele a partir do dropdown do avatar.
  extend(SessionDropdown.prototype, 'items', function (items) {
    if (!app.session.user) return;
    items.add(
      'marketplace-account',
      <LinkButton href={app.route('marketplace.account')} icon="fas fa-th-large">
        {app.translator.trans('ramon-marketplace.forum.nav.dashboard') || 'Dashboard'}
      </LinkButton>,
      85
    );
  });

  // HeaderSecondary: carrinho ao lado das notificações (icon-only, badge).
  extend(HeaderSecondary.prototype, 'items', function (items) {
    items.add('marketplace-cart', <CartDropdown />, 15);
  });

  cartStore.load().catch(() => void 0);
});
