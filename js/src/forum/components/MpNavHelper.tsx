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

/**
 * Tela de "não encontrado" para páginas de curso quando o módulo está
 * desativado no admin (`marketplace_course_enabled` = false). O backend já
 * responde 404 nos endpoints; aqui evitamos chamar a API e mostramos o
 * equivalente de 404 na SPA, com link de volta à loja.
 */
export function renderCoursesUnavailable() {
  const t = (k: string) => app.translator.trans('ramon-marketplace.forum.courses.' + k) as unknown as string;
  return (
    <div className="MarketplacePage MpCourses">
      {MpNavHelper()}
      <div className="container">
        <div className="MpCourses-empty MpEmpty">
          <i className="fas fa-graduation-cap" />
          <p>{t('module_disabled') || 'Os cursos não estão disponíveis.'}</p>
          <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
            {t('go_shop') || 'Ir à loja'}
          </a>
        </div>
      </div>
    </div>
  );
}

export function coursesEnabled(): boolean {
  return !!app.forum.attribute('marketplace_course_enabled');
}

function isAvocadoActive(): boolean {
  const exts = (app as any).extensions;
  if (exts && (exts['ramon/avocado'] || exts['ramon-avocado'])) return true;
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('avocado-theme')) {
    return true;
  }
  return false;
}
