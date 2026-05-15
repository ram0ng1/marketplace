import app from 'flarum/common/app';

/**
 * Wrapper central de chamadas API. Adiciona um `.catch()` que:
 *
 *   1. Loga TODOS os erros no console (o app não usa console.* em nenhum
 *      outro lugar — era impossível debugar produção).
 *   2. Dispara um alert genérico de "rede" em erros 5xx ou status 0
 *      (timeout/offline). Erros 4xx ficam sem alert global — callers que
 *      já tratam continuam tratando, e quem não trata pelo menos vê algo.
 *   3. Re-lança a Promise rejeitada pra callers manterem seu try/catch
 *      específico (cupom inválido, already_owned, etc).
 *
 * Não afeta callers existentes — só adiciona observabilidade.
 */
export function api(method: string, path: string, body?: any): Promise<any> {
  // app.forum só fica populado depois de app.boot() — initializers podem
  // tentar chamar api() antes disso (ex: cart boot best-effort). Resolve
  // apiUrl com fallback relativo pra evitar `Cannot read 'attribute' of undefined`.
  const apiUrl = (app && app.forum && typeof app.forum.attribute === 'function')
    ? app.forum.attribute('apiUrl')
    : '/api';
  return app
    .request({
      method,
      url: apiUrl + path,
      body,
    })
    .catch((e: any) => {
      const status = e?.status ?? 0;
      console.error('[marketplace api]', method, path, { status, error: e?.response?.error, raw: e });

      const isNetworkErr = status === 0 || status >= 500;
      if (isNetworkErr && app?.alerts?.show && app?.translator) {
        const code = status >= 500 ? 'network_5xx' : 'network_offline';
        const msg = app.translator.trans('ramon-marketplace.lib.errors.' + code) as any;
        app.alerts.show({ type: 'error', dismissible: true } as any, msg || 'Erro de rede. Tente novamente.');
      }

      throw e;
    });
}
