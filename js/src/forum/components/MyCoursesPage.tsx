import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { MpNavHelper, coursesEnabled, renderCoursesUnavailable } from './MpNavHelper';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type CourseCard = {
  id: number;
  title: string;
  slug?: string | null;
  image?: string | null;
  lesson_count: number;
  completed: number;
  progress: number;
};

export default class MyCoursesPage extends Page {
  courses: CourseCard[] = [];
  loading = true;
  error: string | null = null;
  private _loadStarted = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpCourses-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.courses.title')));
    if (!loginGuard()) return;
    // Marca ANTES de carregar: sem isso o gate de `view()` dispara um 2º
    // load idêntico no 1º render (dois requests para a mesma tela). O gate
    // continua servindo ao caso que ele existe para: usuário que loga no
    // modal e precisa carregar a página depois.
    this._loadStarted = true;
    this.load();
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      const r = await apiPreload('my_courses', '/marketplace/my/courses');
      this.courses = r.data ?? [];
    } catch (e: any) {
      this.courses = [];
      this.error = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.courses.' + k, vars);
  }

  view() {
    if (!coursesEnabled()) return renderCoursesUnavailable();
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }

    return (
      <div className="MarketplacePage MpCourses">
        {MpNavHelper()}
        <div className="container">
          {this.renderHero()}

          {this.loading ? (
            <div className="MpCourses-grid">
              {[0, 1, 2].map((i) => (
                <div className="MpCourses-card MpCourses-card--skeleton MpSkel-mirror" key={i} aria-hidden="true">
                  <div className="MpSkel MpSkel--cover" />
                  <div className="MpSkel MpSkel--line MpSkel--w-70" />
                  <div className="MpSkel MpSkel--line MpSkel--w-40" />
                </div>
              ))}
            </div>
          ) : this.error ? (
            <div className="MpCourses-error">
              <p>{this.t('load_error')}</p>
              <button type="button" className="MpBtn MpBtn--primary" onclick={() => this.load()}>
                {this.t('retry')}
              </button>
            </div>
          ) : this.courses.length === 0 ? (
            <div className="MpCourses-empty MpEmpty">
              <i className="fas fa-graduation-cap" />
              <p>{this.t('empty')}</p>
              <a href={app.route('marketplace.courses_store')} config={m.route.link} className="MpBtn MpBtn--primary">
                {this.t('browse')}
              </a>
            </div>
          ) : (
            <div className="MpCourses-grid">{this.courses.map((c) => this.renderCard(c))}</div>
          )}
        </div>
      </div>
    );
  }

  renderHero() {
    const total = this.courses.length;
    const done = this.courses.filter((c) => c.progress >= 100).length;
    const inProgress = this.courses.filter((c) => c.progress > 0 && c.progress < 100).length;
    const stats: Array<[number, string]> = [
      [total, this.t('stat_total') as unknown as string],
      [inProgress, this.t('stat_in_progress') as unknown as string],
      [done, this.t('stat_done') as unknown as string],
    ];

    return (
      <header className="MpCoursesHero">
        <div className="MpCoursesHero-head">
          <h1 className="MpCoursesHero-title">{this.t('title')}</h1>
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

  renderCard(course: CourseCard) {
    const href = app.route('marketplace.course', { id: course.id });
    return (
      <a className="MpCourses-card" key={course.id} href={href} config={m.route.link}>
        <div className="MpCourses-cardThumb">
          {course.image ? <img src={course.image} alt={course.title} loading="lazy" /> : <i className="fas fa-graduation-cap" />}
        </div>
        <div className="MpCourses-cardBody">
          <h3>{course.title}</h3>
          <p className="MpCourses-cardMeta">{this.t('lessons_n', { count: course.lesson_count })}</p>
          <div className="MpCourses-progressBar">
            <span style={{ width: course.progress + '%' }} />
          </div>
          <p className="MpCourses-progressLabel">{this.t('progress_n', { percent: course.progress })}</p>
        </div>
      </a>
    );
  }
}
