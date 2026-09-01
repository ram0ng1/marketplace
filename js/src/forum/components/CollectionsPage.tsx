import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';

declare const m: any;

/**
 * Índice de coleções da loja: cada coleção linka para sua vitrine.
 */
export default class CollectionsPage extends Page {
  items: any[] = [];
  loading = true;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.collections.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await apiPreload('collections', '/marketplace/collections');
      this.items = r.data ?? [];
    } catch {
      this.items = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  view() {
    return (
      <div className="MpAccount MpCollections">
        {MpNavHelper()}
        <header className="MpAccount-header">
          <div className="MpAccount-headerTitle">
            <h1>{this.t('title')}</h1>
          </div>
        </header>
        <section className="MpAccount-section">
          {this.loading ? (
            <div className="MpCollections-grid MpSkel-mirror" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div className="MpCollections-card" key={String(i)}>
                  <div className="MpSkel MpSkel--title" />
                  <div className="MpSkel MpSkel--line" />
                  <div className="MpSkel MpSkel--line MpSkel--w-60" />
                  <div className="MpSkel MpSkel--chip MpSkel--chip-sm" />
                </div>
              ))}
            </div>
          ) : this.items.length === 0 ? (
            <p className="MpWishlist-empty">{this.t('empty')}</p>
          ) : (
            <div className="MpCollections-grid">
              {this.items.map((c) => (
                <a href={app.route('marketplace.collection', { slug: c.slug })} config={m.route.link} className="MpCollections-card" key={c.slug}>
                  <h3>{c.name}</h3>
                  {c.description && <p>{c.description}</p>}
                  <span className="MpCollections-count">{this.t('count', { n: c.count })}</span>
                </a>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }
}
