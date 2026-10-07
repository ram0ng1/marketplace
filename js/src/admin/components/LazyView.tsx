import app from 'flarum/admin/app';
import Component, { ComponentAttrs } from 'flarum/common/Component';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import type Mithril from 'mithril';

declare const m: any;

export type ViewLoader = () => Promise<{ default: any }>;

interface LazyViewAttrs extends ComponentAttrs {
  load: ViewLoader;
  props: Record<string, unknown>;
}

/** Classes já baixadas, por loader: cada aba carrega seu chunk uma única vez. */
const loaded = new Map<ViewLoader, any>();
const pending = new Set<ViewLoader>();
const failed = new Set<ViewLoader>();

function ensure(load: ViewLoader): void {
  if (loaded.has(load) || pending.has(load) || failed.has(load)) return;

  pending.add(load);
  load()
    .then((module) => loaded.set(load, module.default))
    .catch(() => failed.add(load))
    .finally(() => {
      pending.delete(load);
      m.redraw();
    });
}

/**
 * Renderiza uma aba do painel cujo código mora num chunk separado (as views do
 * admin só baixam quando a aba é aberta). Enquanto o chunk chega mostra o
 * indicador de carregamento; se a importação falhar, mostra o erro genérico do core.
 */
export default class LazyView extends Component<LazyViewAttrs> {
  view(): Mithril.Children {
    const { load, props } = this.attrs;
    const View = loaded.get(load);
    if (View) return <View {...props} />;

    if (failed.has(load)) {
      return <p className="MpAdminLazyView-error">{app.translator.trans('core.lib.error.generic_message')}</p>;
    }

    ensure(load);

    return <LoadingIndicator />;
  }
}
