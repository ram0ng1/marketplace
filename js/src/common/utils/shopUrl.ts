import app from 'flarum/common/app';

/**
 * Retorna o path configurado pelo admin para a página inicial da loja.
 * Default: `/shop`. Pode ser trocado no admin (Settings → Loja).
 *
 * O forum frontend recebe o path via `marketplace_shop_path` em
 * `app.forum.attribute()`.
 */
export function shopPath(): string {
  const p = String(app.forum.attribute('marketplace_shop_path') || '/shop');
  return p.startsWith('/') ? p : '/' + p;
}
