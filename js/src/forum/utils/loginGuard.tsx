import app from 'flarum/forum/app';

declare const m: any;

/**
 * Verifica se o usuário está logado. Se não estiver, abre o modal de login
 * do Flarum (padrão: lazy import como o core faz) e retorna false.
 *
 * Uso em oninit():
 *   if (!loginGuard()) return;
 *   this.load();
 *
 * As páginas devem checar `app.session.user` em view() para exibir um
 * placeholder enquanto o modal está aberto, e disparar this.load() via
 * _loadStarted quando o usuário efetuar login.
 */
export function loginGuard(): boolean {
  if (app.session.user) return true;
  // Chamado do oninit: o show() faz m.redraw.sync(), e um redraw aninhado no
  // meio do render quebra a árvore do Mithril. O core recomenda adiar.
  setTimeout(showLoginModal, 0);
  return false;
}

function showLoginModal() {
  app.modal.show(() => import('flarum/forum/components/LogInModal'));
}

/**
 * Bloco visual mínimo exibido enquanto o usuário não está logado.
 * Renderizado na view() das páginas /my/* quando !app.session.user.
 */
export function renderLoginRequired(shopHref?: string) {
  const t = (k: string) => app.translator.trans('ramon-marketplace.forum.login_required.' + k) as unknown as string;

  return (
    <div className="MpLoginRequired">
      <i className="fas fa-lock MpLoginRequired-icon" />
      <h2 className="MpLoginRequired-title">{t('title') || 'Faça login para continuar'}</h2>
      <p className="MpLoginRequired-desc">{t('desc') || 'Você precisa estar logado para acessar esta área.'}</p>
      <button className="MpBtn MpBtn--primary" onclick={showLoginModal}>
        <i className="fas fa-sign-in-alt" /> {t('btn') || 'Entrar'}
      </button>
      {shopHref && (
        <a href={shopHref} config={m.route.link} className="MpBtn MpBtn--outline" style={{ marginLeft: 8 }}>
          <i className="fas fa-store" /> {t('go_shop') || 'Ver a loja'}
        </a>
      )}
    </div>
  );
}
