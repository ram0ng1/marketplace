import IndexSidebar from 'flarum/forum/components/IndexSidebar';

declare const m: any;

/**
 * Wrapper que entrega o mesmo padrão de nav mobile usado pelas páginas
 * do avocado e do Flarum core. Em tablet+ fica escondido (display:none),
 * em mobile escapa via position:absolute para o header — é o que aciona
 * o `App-titleControl` (SelectDropdown com os nossos navItems do
 * IndexSidebar) na barra superior do celular.
 *
 * Uso: `{MpNavHelper()}` no topo de cada Page do marketplace.
 */
export function MpNavHelper() {
  return (
    <div className="AvocadoNav-helper MpNav-helper">
      <IndexSidebar />
    </div>
  );
}
