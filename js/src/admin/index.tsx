import app from 'flarum/admin/app';
import MarketplaceAdminPage from './components/MarketplaceAdminPage';

/**
 * Safety net global escopado para o marketplace. Só reage a promise rejections
 * cujo XHR/url claramente pertence à nossa API — sem isso, qualquer falha de
 * outra extensão chega aqui e aparece como "alert do marketplace".
 */
if (typeof window !== 'undefined' && !(window as any).__mpUnhandledHookedAdmin) {
  (window as any).__mpUnhandledHookedAdmin = true;
  window.addEventListener('unhandledrejection', (event) => {
    const reason: any = event.reason;
    const url: string = reason?.options?.url ?? reason?.xhr?.responseURL ?? '';
    if (!url || url.indexOf('/api/marketplace/') === -1) return;

    const status = reason?.status ?? 0;
    console.error('[marketplace admin unhandledrejection]', { status, error: reason?.response?.error, url, raw: reason });
    if (app?.alerts?.show && app?.translator) {
      const code = reason?.response?.error || 'unhandled_promise';
      const msg = app.translator.trans('ramon-marketplace.lib.errors.' + code) as any;
      app.alerts.show({ type: 'error', dismissible: true } as any, msg || 'Algo deu errado. Tente novamente.');
    }
  });
}

app.initializers.add('ramon-marketplace', () => {
  // A permissão que habilita um membro a abrir loja aparece na grade
  // Administração → Permissões (coluna "Criar"); a loja só fica pública
  // após aprovação do admin na aba Vendedores.
  app.registry
    .for('ramon-marketplace')
    .registerPage(MarketplaceAdminPage)
    .registerPermission(
      {
        icon: 'fas fa-store',
        label: app.translator.trans('ramon-marketplace.admin.permissions.sell'),
        permission: 'marketplace.sell',
      },
      'start',
      95
    );
});
