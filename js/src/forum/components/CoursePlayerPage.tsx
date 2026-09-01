import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { api } from '../../common/utils/api';
import { copyValue } from '../../common/utils/clipboard';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';
import { MpNavHelper, coursesEnabled, renderCoursesUnavailable } from './MpNavHelper';
import MpSkeleton from './MpSkeleton';

declare const m: any;
declare const window: any;
declare const document: any;

type LessonState = {
  id: number;
  title: string;
  description?: string | null;
  position: number;
  source: string;
  is_preview: boolean;
  duration_seconds: number;
  unlocked: boolean;
  completed: boolean;
  watched_seconds: number;
  unlock_code: string | null;
  video_url: string | null;
  video_mime?: string;
  has_video: boolean;
};

type CourseData = {
  id: number;
  title: string;
  overview?: string | null;
  heartbeat_interval: number;
  lessons: LessonState[];
};

/**
 * Player do curso. Cada aula só libera a próxima depois de concluída; a
 * conclusão exige tempo real de reprodução (heartbeats monotônicos), e o
 * comprador recebe um código único que digita para abrir a próxima aula.
 *
 * Suporta vídeo self-hosted (<video>), YouTube e Vimeo com rastreio real
 * de progresso; outros embeds caem num rastreio best-effort por relógio.
 */
export default class CoursePlayerPage extends Page {
  courseId = 0;
  course: CourseData | null = null;
  loading = true;
  error: string | null = null;
  currentIndex = 0;
  unlockInputs: Record<number, string> = {};
  unlocking: Record<number, boolean> = {};
  copied = false;
  private _loadStarted = false;

  /* rastreio de reprodução */
  private position = 0;
  private lastSent = 0;
  private heartbeatTimer: any = null;
  private wallClockTimer: any = null;
  private ytPlayer: any = null;
  private vimeoPlayer: any = null;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MpCoursePlayer-body';
    this.courseId = Number(m.route.param('id'));
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.courses.title')));
    if (!loginGuard()) return;
    // Marca ANTES de carregar: sem isso o gate de `view()` dispara um 2º
    // load idêntico no 1º render (dois requests para a mesma tela). O gate
    // continua servindo ao caso que ele existe para: usuário que loga no
    // modal e precisa carregar a página depois.
    this._loadStarted = true;
    this.load();
  }

  onremove() {
    this.teardownPlayer();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.courses.' + k, vars);
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      const r = await api('GET', `/marketplace/courses/${this.courseId}`);
      this.course = r.data;
      const firstUnlocked = (this.course?.lessons ?? []).findIndex((l) => l.unlocked);
      this.currentIndex = firstUnlocked >= 0 ? firstUnlocked : 0;
    } catch (e: any) {
      this.course = null;
      this.error = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  currentLesson(): LessonState | null {
    if (!this.course) return null;
    return this.course.lessons[this.currentIndex] ?? null;
  }

  selectLesson(index: number) {
    const lesson = this.course?.lessons[index];
    if (!lesson || !lesson.unlocked) return;
    this.teardownPlayer();
    this.currentIndex = index;
    this.position = 0;
    this.lastSent = 0;
    m.redraw();
  }

  async unlock(lesson: LessonState) {
    const code = (this.unlockInputs[lesson.id] || '').trim();
    if (!code) return;
    this.unlocking[lesson.id] = true;
    m.redraw();
    try {
      await api('POST', `/marketplace/courses/${this.courseId}/lessons/${lesson.id}/unlock`, { code });
      this.unlockInputs[lesson.id] = '';
      await this.load();
      const idx = (this.course?.lessons ?? []).findIndex((l) => l.id === lesson.id);
      if (idx >= 0) this.selectLesson(idx);
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, this.t('code_invalid'));
    } finally {
      this.unlocking[lesson.id] = false;
      m.redraw();
    }
  }

  /** ClickFix: código é valor opaco — uma linha, sem caractere de controle. */
  async copyCode(code: string) {
    // Permissão negada ou conteúdo recusado: o código segue visível na tela
    // para cópia manual, então não há o que avisar aqui.
    if (!(await copyValue(code))) return;
    this.copied = true;
    m.redraw();
    setTimeout(() => {
      this.copied = false;
      m.redraw();
    }, 1600);
  }

  /* ---- rastreio de progresso ---- */

  private heartbeatInterval(): number {
    return Math.max(1, this.course?.heartbeat_interval || 10);
  }

  private async sendHeartbeat(lesson: LessonState, position: number, force = false) {
    const now = Date.now() / 1000;
    if (!force && now - this.lastSent < this.heartbeatInterval()) return;
    this.lastSent = now;
    try {
      const r = await api('POST', `/marketplace/courses/${this.courseId}/lessons/${lesson.id}/progress`, {
        position: Math.round(position),
      });
      const data = r?.data;
      if (data?.completed) {
        const cur = this.course?.lessons.find((l) => l.id === lesson.id);
        if (cur && !cur.completed) {
          cur.completed = true;
          cur.unlock_code = data.unlock_code;
          const next = this.course?.lessons.find((l) => l.position > cur.position);
          if (next) next.unlocked = true;
          m.redraw();
        }
      }
    } catch {
      /* heartbeat falho não interrompe a reprodução; tenta no próximo tick */
    }
  }

  private teardownPlayer() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.wallClockTimer) {
      clearInterval(this.wallClockTimer);
      this.wallClockTimer = null;
    }
    if (this.ytPlayer && typeof this.ytPlayer.destroy === 'function') {
      try {
        this.ytPlayer.destroy();
      } catch {
        /* player já removido */
      }
    }
    this.ytPlayer = null;
    this.vimeoPlayer = null;
  }

  private detectProvider(url: string): 'youtube' | 'vimeo' | 'other' {
    if (/youtube\.com|youtu\.be/.test(url)) return 'youtube';
    if (/vimeo\.com/.test(url)) return 'vimeo';
    return 'other';
  }

  private youtubeId(url: string): string | null {
    const m1 = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
    return m1 ? m1[1] : null;
  }

  private vimeoId(url: string): string | null {
    const m1 = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return m1 ? m1[1] : null;
  }

  private loadScript(src: string): Promise<void> {
    return new Promise((resolve) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      document.head.appendChild(s);
    });
  }

  private setupUploadPlayer(el: HTMLVideoElement, lesson: LessonState) {
    el.addEventListener('timeupdate', () => {
      this.position = el.currentTime;
      this.sendHeartbeat(lesson, this.position);
    });
    // Heartbeat forçado no fim — garante que a posição final (último
    // segundo) chegue ao servidor para liberar o código.
    el.addEventListener('ended', () => {
      this.sendHeartbeat(lesson, el.duration || el.currentTime, true);
    });
  }

  private async setupYouTube(containerId: string, lesson: LessonState) {
    const vid = lesson.video_url ? this.youtubeId(lesson.video_url) : null;
    if (!vid) return;
    await this.loadScript('https://www.youtube.com/iframe_api');
    const ready = () =>
      new Promise<void>((resolve) => {
        if (window.YT && window.YT.Player) return resolve();
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (typeof prev === 'function') prev();
          resolve();
        };
      });
    await ready();
    this.ytPlayer = new window.YT.Player(containerId, {
      videoId: vid,
      playerVars: { rel: 0, modestbranding: 1 },
      events: {
        onReady: () => {
          this.heartbeatTimer = setInterval(() => {
            try {
              const cur = this.ytPlayer?.getCurrentTime?.() ?? 0;
              const state = this.ytPlayer?.getPlayerState?.();
              /* 1 = playing */
              if (state === 1) {
                this.position = cur;
                this.sendHeartbeat(lesson, cur);
              }
            } catch {
              /* player ainda inicializando */
            }
          }, 1000);
        },
        onStateChange: (e: any) => {
          /* 0 = ENDED → heartbeat forçado com a duração (último segundo). */
          if (e?.data === 0) {
            try {
              const dur = this.ytPlayer?.getDuration?.() ?? lesson.duration_seconds;
              this.sendHeartbeat(lesson, dur, true);
            } catch {
              /* ignore */
            }
          }
        },
      },
    });
  }

  private async setupVimeo(el: HTMLElement, lesson: LessonState) {
    await this.loadScript('https://player.vimeo.com/api/player.js');
    if (!window.Vimeo) return;
    this.vimeoPlayer = new window.Vimeo.Player(el);
    this.vimeoPlayer.on('timeupdate', (data: any) => {
      this.position = data?.seconds ?? 0;
      this.sendHeartbeat(lesson, this.position);
    });
    this.vimeoPlayer.on('ended', (data: any) => {
      this.sendHeartbeat(lesson, data?.duration ?? lesson.duration_seconds, true);
    });
  }

  private setupWallClock(lesson: LessonState) {
    /* fallback best-effort: conta segundos com a aba visível */
    this.wallClockTimer = setInterval(() => {
      if (document.hidden) return;
      this.position += 1;
      this.sendHeartbeat(lesson, this.position);
    }, 1000);
  }

  view() {
    if (!coursesEnabled()) return renderCoursesUnavailable();
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
    }

    if (this.loading) {
      return (
        <div className="MarketplacePage MpCoursePlayer">
          <div className="container">
            <MpSkeleton variant="course" />
          </div>
        </div>
      );
    }

    if (this.error || !this.course) {
      return (
        <div className="MarketplacePage MpCoursePlayer">
          <div className="container">
            <div className="MpCoursePlayer-error">
              <i className="fas fa-exclamation-triangle" />
              <p>{this.error === 'permission_denied' ? this.t('no_access') : this.t('load_error')}</p>
              <a href={app.route('marketplace.my_courses')} config={m.route.link} className="MpBtn MpBtn--primary">
                {this.t('back_to_courses')}
              </a>
            </div>
          </div>
        </div>
      );
    }

    const lesson = this.currentLesson();
    const total = this.course.lessons.length;
    const done = this.course.lessons.filter((l) => l.completed).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const totalDur = this.course.lessons.reduce((s, l) => s + (l.duration_seconds || 0), 0);

    return (
      <div className="MarketplacePage MpCoursePlayer">
        {MpNavHelper()}
        <div className="container">
          <div className="MpCoursePlayer-banner">
            <div className="MpCoursePlayer-breadcrumbs">
              <a href={app.route('marketplace.my_courses')} config={m.route.link}>
                {this.t('title')}
              </a>
              <i className="fas fa-chevron-right" />
              <span className="is-current">{this.course.title}</span>
            </div>
            <div className="MpCoursePlayer-bannerRow">
              <div>
                <h1 className="MpCoursePlayer-title">{this.course.title}</h1>
                <div className="MpCoursePlayer-meta">
                  <span>
                    <i className="fas fa-play-circle" /> {this.t('lessons_n', { count: total })}
                  </span>
                  {totalDur > 0 && (
                    <span>
                      <i className="fas fa-clock" /> {this.fmtDur(totalDur)}
                    </span>
                  )}
                  <span>
                    <i className="fas fa-circle-check" /> {this.t('progress_n', { percent: pct })}
                  </span>
                </div>
              </div>
              <div className="MpCoursePlayer-bannerActions">
                <span className="MpCoursePlayer-enrolled">
                  <i className="fas fa-circle-check" /> {this.t('enrolled')}
                </span>
              </div>
            </div>
          </div>

          <div className="MpCoursePlayer-workspace">
            <div className="MpCoursePlayer-left">{lesson ? this.renderLesson(lesson) : <p>{this.t('no_lessons')}</p>}</div>
            <aside className="MpCoursePlayer-right">{this.renderLessonList()}</aside>
          </div>
        </div>
      </div>
    );
  }

  renderLessonList() {
    if (!this.course) return null;
    const total = this.course.lessons.length;
    const done = this.course.lessons.filter((l) => l.completed).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return (
      <div className="MpCoursePlayer-panel">
        <h3 className="MpCoursePlayer-panelTitle">
          <i className="fas fa-list-check" /> {this.t('course_content')}
        </h3>
        <div className="MpCoursePlayer-progressRow">
          {this.t('lessons_done', { done, total })} · {this.t('progress_n', { percent: pct })}
          <div className="MpCoursePlayer-progressBar">
            <span style={{ width: pct + '%' }} />
          </div>
        </div>
        <div className="MpCoursePlayer-syllabus">
          {this.course.lessons.map((l, i) => (
            <button
              type="button"
              key={l.id}
              className={
                'MpCoursePlayer-lessonRow' +
                (i === this.currentIndex ? ' is-active' : '') +
                (l.completed ? ' is-completed' : '') +
                (l.unlocked ? ' is-unlocked' : ' is-locked')
              }
              disabled={!l.unlocked}
              onclick={() => this.selectLesson(i)}
            >
              <span className="MpCoursePlayer-lessonLeft">
                <span className="MpCoursePlayer-lessonNum">
                  {l.completed ? (
                    <i className="fas fa-check" />
                  ) : i === this.currentIndex ? (
                    <i className="fas fa-play" />
                  ) : !l.unlocked ? (
                    <i className="fas fa-lock" />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="MpCoursePlayer-lessonInfo">
                  <span className="MpCoursePlayer-lessonName">{l.title}</span>
                  {l.duration_seconds > 0 && <span className="MpCoursePlayer-lessonDur">{this.fmtDur(l.duration_seconds)}</span>}
                </span>
              </span>
              {i === this.currentIndex ? (
                <span className="MpCoursePlayer-playingTag">{this.t('watching')}</span>
              ) : !l.unlocked ? (
                <i className="fas fa-lock MpCoursePlayer-lockMini" />
              ) : l.is_preview ? (
                <span className="MpCoursePlayer-previewTag">{this.t('preview')}</span>
              ) : null}
            </button>
          ))}
        </div>
      </div>
    );
  }

  fmtDur(seconds: number): string {
    const s = Math.max(0, Math.round(seconds));
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60);
    return h + 'h ' + String(m % 60).padStart(2, '0');
  }

  renderLesson(lesson: LessonState) {
    if (!lesson.unlocked) {
      return this.renderLocked(lesson);
    }

    const total = this.course?.lessons.length ?? 0;
    return (
      <div className="MpCoursePlayer-lesson" key={'lesson-' + lesson.id}>
        <div className="MpCoursePlayer-video">{this.renderPlayer(lesson)}</div>
        <div className="MpCoursePlayer-overviewCard">
          <span className="MpCoursePlayer-lessonEyebrow">
            {this.t('lesson_n_of_m', { n: this.currentIndex + 1, total })}
            {lesson.duration_seconds > 0 && ' · ' + this.fmtDur(lesson.duration_seconds)}
          </span>
          <h2>{lesson.title}</h2>
          {lesson.description && <p className="MpCoursePlayer-about">{lesson.description}</p>}

          {lesson.completed && lesson.unlock_code && this.renderUnlockCode(lesson)}
        </div>
      </div>
    );
  }

  renderPlayer(lesson: LessonState) {
    if (lesson.source === 'upload') {
      if (!lesson.video_url) return <div className="MpCoursePlayer-noVideo">{this.t('video_not_ready')}</div>;
      return (
        <video
          controls
          controlsList="nodownload"
          src={lesson.video_url}
          oncreate={(vnode: any) => this.setupUploadPlayer(vnode.dom as HTMLVideoElement, lesson)}
        />
      );
    }

    /* embed */
    if (!lesson.video_url) return <div className="MpCoursePlayer-noVideo">{this.t('video_not_ready')}</div>;
    const provider = this.detectProvider(lesson.video_url);

    if (provider === 'youtube') {
      const containerId = 'mp-yt-' + lesson.id;
      return <div id={containerId} className="MpCoursePlayer-embed" oncreate={() => this.setupYouTube(containerId, lesson)} />;
    }

    if (provider === 'vimeo') {
      const vid = this.vimeoId(lesson.video_url);
      return (
        <iframe
          className="MpCoursePlayer-embed"
          src={'https://player.vimeo.com/video/' + vid}
          allow="autoplay; fullscreen; picture-in-picture"
          allowfullscreen
          oncreate={(vnode: any) => this.setupVimeo(vnode.dom as HTMLElement, lesson)}
        />
      );
    }

    return <iframe className="MpCoursePlayer-embed" src={lesson.video_url} allowfullscreen oncreate={() => this.setupWallClock(lesson)} />;
  }

  renderUnlockCode(lesson: LessonState) {
    return (
      <div className="MpCoursePlayer-codeBox">
        <i className="fas fa-key" />
        <div>
          <strong>{this.t('unlock_code_label')}</strong>
          <code className="MpCoursePlayer-code">{lesson.unlock_code}</code>
          <small>{this.t('unlock_code_hint')}</small>
        </div>
        <button type="button" className="MpBtn MpBtn--ghost" onclick={() => this.copyCode(lesson.unlock_code as string)}>
          <i className={this.copied ? 'fas fa-check' : 'fas fa-copy'} /> {this.copied ? this.t('copied') : this.t('copy_code')}
        </button>
      </div>
    );
  }

  renderLocked(lesson: LessonState) {
    return (
      <div className="MpCoursePlayer-locked">
        <i className="fas fa-lock MpCoursePlayer-lockIcon" />
        <h2>{lesson.title}</h2>
        <p>{this.t('locked_hint')}</p>
        <div className="MpCoursePlayer-unlockForm">
          <input
            type="text"
            className="FormControl"
            placeholder={this.t('unlock_prompt') as unknown as string}
            value={this.unlockInputs[lesson.id] || ''}
            oninput={(e: InputEvent) => (this.unlockInputs[lesson.id] = (e.target as HTMLInputElement).value)}
          />
          <button
            type="button"
            className="MpBtn MpBtn--primary"
            disabled={this.unlocking[lesson.id] || !(this.unlockInputs[lesson.id] || '').trim()}
            onclick={() => this.unlock(lesson)}
          >
            {this.unlocking[lesson.id] ? this.t('unlocking') : this.t('unlock_button')}
          </button>
        </div>
      </div>
    );
  }
}
