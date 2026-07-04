import app from 'flarum/admin/app';

/**
 * Abas do admin que somem quando o recurso correspondente está DESLIGADO nas
 * Configurações — mesma ideia do kill-switch de vendedores: não poluir o painel
 * com features que o operador não ativou. Usado pelo {@link AdminNav} (esconde
 * a aba do nav) e pelo MarketplaceAdminPage (acesso direto via `?tab=` cai no
 * dashboard).
 *
 * `def` é o default do setting (registrado em extend.php): vendedores nascem
 * desligados ('0'), os demais recursos nascem ligados ('1').
 */
const FEATURE_TABS: Array<{ key: string; def: '0' | '1'; tabs: string[] }> = [
  { key: 'sellers_enabled', def: '0', tabs: ['sellers', 'seller-reviews', 'payouts'] },
  { key: 'course_enabled', def: '1', tabs: ['courses'] },
  { key: 'book_enabled', def: '1', tabs: ['books'] },
  { key: 'plans_enabled', def: '1', tabs: ['plans'] },
  { key: 'composer_enabled', def: '1', tabs: ['packages', 'licenses'] },
  { key: 'collections_enabled', def: '1', tabs: ['collections'] },
  { key: 'giftcards_enabled', def: '1', tabs: ['gift-cards'] },
];

/** Conjunto de abas (por slug) que devem ser escondidas no estado atual. */
export function hiddenAdminTabs(): Set<string> {
  const hidden = new Set<string>();
  for (const f of FEATURE_TABS) {
    const raw = app.data.settings?.['marketplace.' + f.key];
    const on = (raw ?? f.def) === '1';
    if (!on) f.tabs.forEach((t) => hidden.add(t));
  }
  return hidden;
}
