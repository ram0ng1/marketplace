import { override } from 'flarum/common/extend';
import SellerProfileSection from './components/SellerProfileSection';

declare const m: any;
declare const flarum: any;

/**
 * Injeta a seção "Vendedor" (vitrine + nota + avaliações) no perfil do usuário,
 * substituindo a antiga página /loja/{slug}. As avaliações passam a ser do
 * próprio usuário (no perfil dele).
 *
 * O tema avocado reescreve o perfil num `AvocadoUserBase` cujo `view()` NÃO
 * chama super, então o override do core UserPage não alcança o perfil avocado.
 * Espelhamos o padrão do conector verified: pegamos o protótipo-base via
 * `flarum.reg.onLoad('ramon-avocado', …)` e embrulhamos o `view`. Para temas
 * sem avocado, um override do core UserPage cobre o caso — limitado à rota /u/
 * para não vazar a seção em /settings (que também deriva de UserPage).
 */
function findVnodeByClass(tree: any, cls: string): any {
  if (!tree) return null;
  if (Array.isArray(tree)) {
    for (const c of tree) {
      const f = findVnodeByClass(c, cls);
      if (f) return f;
    }
    return null;
  }
  if (typeof tree !== 'object') return null;
  const attrs = tree.attrs || {};
  const cn = attrs.className || attrs.class;
  if (typeof cn === 'string' && cn.split(' ').indexOf(cls) !== -1) return tree;
  if (tree.children) return findVnodeByClass(tree.children, cls);
  return null;
}

function injectSection(tree: any, user: any): void {
  if (!user) return;
  const host = findVnodeByClass(tree, 'AvocadoUserPage-bodyInner') || findVnodeByClass(tree, 'UserPage-content');
  if (!host) return;
  // Sem `key`: o vnode do componente fica SEMPRE como primeiro filho (renderiza
  // null quando o usuário não é vendedor), então o índice é estável e não há
  // mistura keyed/unkeyed com os filhos originais.
  const section = m(SellerProfileSection, { user });
  const existing = host.children;
  const base = existing == null ? [] : Array.isArray(existing) ? existing.slice() : [existing];
  host.children = [section, ...base];
}

const patchedProtos = new WeakSet<object>();

export default function addSellerProfileSection(): void {
  // ── Perfil do avocado (AvocadoUserBase) ─────────────────────────────────────
  flarum.reg.onLoad('ramon-avocado', 'forum/components/UserProfilePage', (mod: any) => {
    if (!mod) return;
    const Posts = mod.AvocadoUserPostsPage;
    const sample = Posts || mod.AvocadoUserDiscussionsPage || mod.AvocadoUserLikesPage || mod.AvocadoUserMentionsPage;
    if (!sample || !sample.prototype) return;

    const baseProto = Object.getPrototypeOf(sample.prototype);
    if (!baseProto || typeof baseProto.view !== 'function' || patchedProtos.has(baseProto)) return;
    patchedProtos.add(baseProto);

    const originalView = baseProto.view;
    baseProto.view = function (this: any, ...args: unknown[]) {
      const tree = originalView.apply(this, args);
      try {
        // Só na aba principal (Posts/atividade), não em cada sub-aba do perfil.
        if (!Posts || this instanceof Posts) injectSection(tree, this.user);
      } catch {
        /* integração opcional — nunca derruba o render do perfil */
      }
      return tree;
    };
  });

  // ── Fallback: temas sem avocado (core UserPage), só na rota /u/ ──────────────
  override('flarum/forum/components/UserPage', 'view', function (this: any, original: Function, ...args: unknown[]) {
    const tree = original ? original.apply(this, args) : null;
    try {
      if (String(m.route.get() || '').indexOf('/u/') === 0) injectSection(tree, this.user);
    } catch {
      /* defensivo */
    }
    return tree;
  });
}
