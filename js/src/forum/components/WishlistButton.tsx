import app from 'flarum/forum/app';
import Component from 'flarum/common/Component';
import LogInModal from 'flarum/forum/components/LogInModal';
import { wishlistStore } from '../utils/wishlist';

interface Attrs {
  productId: number;
  className?: string;
}

/**
 * Botão coração de wishlist. Alterna o produto na lista de desejos do comprador
 * (otimista, via wishlistStore). Guest → abre o modal de login.
 */
export default class WishlistButton extends Component<Attrs> {
  oninit(vnode: any) {
    super.oninit(vnode);
    wishlistStore.ensureLoaded();
  }

  view() {
    const id = Number(this.attrs.productId);
    const active = wishlistStore.has(id);
    const label = active
      ? app.translator.trans('ramon-marketplace.forum.wishlist.remove')
      : app.translator.trans('ramon-marketplace.forum.wishlist.add');
    return (
      <button
        type="button"
        className={'MpBtn MpWishlistBtn ' + (active ? 'is-active ' : '') + (this.attrs.className ?? '')}
        title={label as unknown as string}
        aria-pressed={active ? 'true' : 'false'}
        onclick={() => this.toggle(id)}
      >
        <i className={(active ? 'fas' : 'far') + ' fa-heart'} />
      </button>
    );
  }

  async toggle(id: number) {
    if (!app.session.user) {
      app.modal.show(LogInModal);
      return;
    }
    try {
      const nowIn = await wishlistStore.toggle(id);
      app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.forum.wishlist.' + (nowIn ? 'added' : 'removed')));
    } catch {
      // wishlistStore.toggle já reverteu o estado otimista.
    }
  }
}
