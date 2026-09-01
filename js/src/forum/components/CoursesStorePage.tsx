import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { MpNavHelper, coursesEnabled, renderCoursesUnavailable } from './MpNavHelper';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';

declare const m: any;

type CourseProduct = {
  id: number;
  name: string;
  slug: string;
  image?: string | null;
  price: number;
  description?: string | null;
  billing_cycle: string;
  already_owned: boolean;
  course_id: number | null;
  lesson_count: number;
};

/**
 * Vitrine de cursos — reaproveita os MESMOS componentes/efeitos da loja
 * (classes .MpShop) para ficar idêntica visualmente, só filtrando cursos.
 */
export default class CoursesStorePage extends Page {
  products: CourseProduct[] = [];
  loading = true;
  error: string | null = null;
  search = '';
  private searchTimer: any = null;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MarketplaceShopPage MpShop-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.course_store.title')));
    this.load();
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      const qs = this.search.trim() ? '?search=' + encodeURIComponent(this.search.trim()) : '';
      // Sem busca, a listagem já veio embutida no boot (PreloadPageData).
      const r = qs ? await api('GET', '/marketplace/courses-store' + qs) : await apiPreload('courses_store', '/marketplace/courses-store');
      this.products = r.data ?? [];
    } catch (e: any) {
      this.products = [];
      this.error = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.course_store.' + k, vars);
  }

  onSearch(v: string) {
    this.search = v;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), 300);
  }

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  view() {
    if (!coursesEnabled()) return renderCoursesUnavailable();
    return (
      <div className="MarketplacePage MpCoursesPage">
        {MpNavHelper()}
        <div className="MpShop">
          {this.renderHero()}

          <section className="MpShop-section">
            <div className="MpShop-toolbar">
              <div className="MpShop-searchWrap">
                <i className="fas fa-search" />
                <input
                  type="text"
                  placeholder={this.t('search_placeholder') as unknown as string}
                  value={this.search}
                  oninput={(e: InputEvent) => this.onSearch((e.target as HTMLInputElement).value)}
                />
              </div>
            </div>

            {this.loading ? (
              <div className="MpCourseCard-grid">
                {[0, 1, 2].map((i) => (
                  <div className="MpCourseCard MpCourseCard--skeleton MpSkel-mirror" key={i} aria-hidden="true">
                    <div className="MpSkel MpSkel--cover" />
                    <div className="MpSkel MpSkel--line MpSkel--w-70" />
                    <div className="MpSkel MpSkel--line MpSkel--w-40" />
                    <div className="MpSkel MpSkel--pricePill" />
                  </div>
                ))}
              </div>
            ) : this.error ? (
              <div className="MpShop-empty MpEmpty">
                <i className="fas fa-exclamation-triangle" />
                <p>{this.t('load_error')}</p>
              </div>
            ) : this.products.length === 0 ? (
              <div className="MpShop-empty MpEmpty">
                <i className="fas fa-graduation-cap" />
                <p>{this.t('empty')}</p>
              </div>
            ) : (
              <div className="MpCourseCard-grid">{this.products.map((p) => this.renderCard(p))}</div>
            )}
          </section>
        </div>
      </div>
    );
  }

  renderHero() {
    const total = this.products.length;
    const lessons = this.products.reduce((s, p) => s + (p.lesson_count || 0), 0);
    const free = this.products.filter((p) => p.price <= 0).length;
    const stats: Array<[number, string]> = [
      [total, this.t('stat_courses') as unknown as string],
      [lessons, this.t('stat_lessons') as unknown as string],
      [free, this.t('stat_free') as unknown as string],
    ];

    return (
      <header className="MpCoursesHero">
        <div className="MpCoursesHero-head">
          <h1 className="MpCoursesHero-title">
            {this.t('hero_lead')} <span className="MpCoursesHero-accent">{this.t('hero_highlight')}</span>
          </h1>
          <p className="MpCoursesHero-sub">{this.t('subtitle')}</p>
        </div>
        {!this.loading && total > 0 && (
          <div className="MpCoursesHero-stats">
            {stats.map(([n, label]) => (
              <div className="MpCoursesHero-stat" key={label}>
                <strong>{n}</strong>
                <small>{label}</small>
              </div>
            ))}
          </div>
        )}
      </header>
    );
  }

  renderCard(p: CourseProduct) {
    const color = this.colorFor(p.name);
    const isFree = p.price <= 0;
    const owned = !!p.already_owned;
    const href = owned && p.course_id ? app.route('marketplace.course', { id: p.course_id }) : productUrl(p);
    const cover = p.image ? `url(/assets/marketplace/${p.image}) center / cover` : `linear-gradient(135deg, ${color}, ${color}b3)`;
    const badge = owned ? this.t('owned') || 'Adquirido' : isFree ? this.t('free') || 'Grátis' : this.t('first_free') || '1ª aula grátis';

    return (
      <a href={href} config={m.route.link} className="MpCourseCard" key={p.id}>
        <div className="MpCourseCard-cover" style={{ background: cover }}>
          {!p.image && <i className="fas fa-graduation-cap MpCourseCard-coverIcon" />}
          <span className={'MpCourseCard-badge' + (owned ? ' is-owned' : isFree ? ' is-free' : '')}>{badge}</span>
          <span className="MpCourseCard-lessons">
            <i className="fas fa-play-circle" /> {this.t('lessons_n', { count: p.lesson_count })}
          </span>
        </div>
        <div className="MpCourseCard-body">
          <h3 className="MpCourseCard-title">{p.name}</h3>
          {p.description && p.description.trim() !== '' && <p className="MpCourseCard-desc">{p.description}</p>}
          <div className="MpCourseCard-foot">
            <span className="MpCourseCard-price">{isFree ? this.t('free') || 'Grátis' : formatMoney(p.price)}</span>
            <span className="MpCourseCard-cta">
              {owned ? this.t('continue') : this.t('view')} <i className="fas fa-arrow-right" />
            </span>
          </div>
        </div>
      </a>
    );
  }
}
