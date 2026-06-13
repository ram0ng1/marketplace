import app from 'flarum/forum/app';
import { extend } from 'flarum/common/extend';
import LinkButton from 'flarum/common/components/LinkButton';
import UserPage from 'flarum/forum/components/UserPage';
import SellerProfileSection from './components/SellerProfileSection';

declare const m: any;
declare const flarum: any;

/**
 * Aba "Vendedor" no perfil do usuário (substitui a antiga página /loja/{slug}).
 * A vitrine + avaliações ficam vinculadas ao próprio usuário, numa aba ao lado
 * de Posts/Discussões. A aba só aparece em quem tem loja ATIVA
 * (`marketplaceSellerActive`, atributo público do UserResource).
 *
 * Tema avocado: o perfil é um `AvocadoUserBase` cujo `view()` monta a nav a
 * partir de `page.navItems()` (core), então `extend(UserPage.prototype,
 * 'navItems')` alcança as duas variantes. A página da aba estende o próprio
 * `AvocadoUserBase` para herdar o layout (hero + nav); fora do avocado, cai no
 * core `UserPage`.
 */
const ROUTE = 'marketplace.user_seller';

class CoreSellerUserPage extends UserPage {
  content() {
    return m(SellerProfileSection, { user: (this as any).user });
  }
}

export default function addSellerProfileTab(): void {
  app.routes[ROUTE] = { path: '/u/:username/loja', component: CoreSellerUserPage };

  // No avocado, estende o AvocadoUserBase para herdar hero + nav do tema.
  flarum.reg.onLoad('ramon-avocado', 'forum/components/UserProfilePage', (mod: any) => {
    const sample = mod?.AvocadoUserPostsPage;
    if (!sample) return;
    const Base = Object.getPrototypeOf(sample);
    if (typeof Base !== 'function') return;

    class AvocadoSellerUserPage extends Base {
      content() {
        return m(SellerProfileSection, { user: (this as any).user });
      }
    }
    (app.routes[ROUTE] as any).component = AvocadoSellerUserPage;
  });

  // Aba "Vendedor" — só em perfis com loja ativa.
  extend(UserPage.prototype, 'navItems', function (this: any, items: any) {
    const user = this.user;
    if (!user || typeof user.attribute !== 'function' || !user.attribute('marketplaceSellerActive')) return;

    const username = typeof user.slug === 'function' ? user.slug() : user.username();
    items.add(
      'marketplace-seller',
      LinkButton.component(
        { href: app.route(ROUTE, { username }), icon: 'fas fa-store' },
        app.translator.trans('ramon-marketplace.forum.seller_profile.tab')
      ),
      50
    );
  });
}
