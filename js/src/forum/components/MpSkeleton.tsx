import type Mithril from 'mithril';

declare const m: any;

interface Attrs {
  variant?: 'list' | 'cards' | 'detail';
  count?: number;
}

/**
 * Skeleton de carregamento padrão do marketplace (forum). Usa os tokens MP e a
 * animação shimmer (.MpSkel) — substitui o spinner nas páginas em loading,
 * deixando a percepção de carregamento mais suave e consistente com a loja.
 *
 *   <MpSkeleton variant="cards" />   grade de cards (loja, planos)
 *   <MpSkeleton variant="list" />    lista de linhas (pedidos, downloads)
 *   <MpSkeleton variant="detail" />  página de detalhe (produto, pedido)
 */
export default class MpSkeleton {
  view(vnode: Mithril.Vnode<Attrs>) {
    const variant = vnode.attrs.variant || 'list';
    const count = vnode.attrs.count ?? (variant === 'cards' ? 6 : variant === 'list' ? 5 : 1);

    if (variant === 'cards') {
      return (
        <div className="MpShop-grid MpSkel-cards">
          {Array.from({ length: count }).map((_, i) => (
            <div className="MpShop-card MpShop-card--skeleton" key={i}>
              <div className="MpSkel-cardHead">
                <div className="MpSkel MpSkel--avatar" />
                <div className="MpSkel-cardHeadText">
                  <div className="MpSkel MpSkel--title" />
                  <div className="MpSkel MpSkel--line MpSkel--short" />
                </div>
              </div>
              <div className="MpSkel MpSkel--line" />
              <div className="MpSkel MpSkel--line MpSkel--short" />
            </div>
          ))}
        </div>
      );
    }

    if (variant === 'detail') {
      return (
        <div className="MpSkel-detail">
          <div className="MpSkel MpSkel--hero" />
          <div className="MpSkel MpSkel--title" />
          <div className="MpSkel MpSkel--line" />
          <div className="MpSkel MpSkel--line" />
          <div className="MpSkel MpSkel--line MpSkel--short" />
        </div>
      );
    }

    return (
      <div className="MpSkel-list">
        {Array.from({ length: count }).map((_, i) => (
          <div className="MpSkel-row" key={i}>
            <div className="MpSkel MpSkel--avatar" />
            <div className="MpSkel-rowText">
              <div className="MpSkel MpSkel--line" />
              <div className="MpSkel MpSkel--line MpSkel--short" />
            </div>
          </div>
        ))}
      </div>
    );
  }
}
