import app from 'flarum/forum/app';
import IndexSidebar from 'flarum/forum/components/IndexSidebar';

declare const m: any;

/**
 * Wrapper que entrega o padrão de nav mobile usado pelas páginas do
 * tema Avocado: em desktop fica escondido, em mobile escapa via CSS
 * do Avocado (position:absolute) pro header — é o que aciona o
 * `App-titleControl` (SelectDropdown) na barra superior do celular.
 *
 * SEM o tema Avocado o helper não tem como "escapar" — o nav fica em
 * fluxo normal e empurra o conteúdo da página inteira pra baixo. Por
 * isso retornamos null nesse caso. Detecção é feita via `app.extensions`,
 * com fallback pra classe `avocado-theme` que o próprio tema adiciona
 * em <html> no boot.
 *
 * Uso: `{MpNavHelper()}` no topo de cada Page do marketplace.
 */
export function MpNavHelper() {
  if (!isAvocadoActive()) return null;
  return (
    <div className="AvocadoNav-helper MpNav-helper">
      <IndexSidebar />
    </div>
  );
}

function isAvocadoActive(): boolean {
  const exts = (app as any).extensions;
  if (exts && (exts['ramon/avocado'] || exts['ramon-avocado'])) return true;
  if (typeof document !== 'undefined'
      && document.documentElement.classList.contains('avocado-theme')) {
    return true;
  }
  return false;
}
