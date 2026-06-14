import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';

declare const m: any;

type Lesson = {
  id: number;
  title: string;
  description?: string | null;
  position: number;
  source: string;
  video_url?: string | null;
  original_filename?: string | null;
  file_size?: number;
  has_file?: boolean;
  duration_seconds: number;
  is_preview: boolean;
};

type CourseDetail = {
  id: number;
  title: string;
  slug?: string | null;
  overview?: string | null;
  intro_video_url?: string | null;
  active: boolean;
  unlock_threshold_pct: number;
  heartbeat_interval: number;
  lessons: Lesson[];
  products: Array<{ id: number; name: string }>;
};

/**
 * Admin de cursos: lista todos os cursos e, ao abrir um, edita seus
 * metadados e as aulas (embed ou vídeo self-hosted). A venda é
 * configurada na tela de produto, ligando um produto ao curso.
 */
export default class CoursesView {
  courses: any[] = [];
  loading = true;
  selected: CourseDetail | null = null;
  detailLoading = false;
  draftTitle = '';
  newLesson: Partial<Lesson> = { title: '', source: 'embed', video_url: '', is_preview: false };
  uploadingFor: number | null = null;
  uploadProgress = 0;
  removingVideoFor: number | null = null;
  newProductPrice = '';
  creatingProduct = false;

  oninit() {
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.courses.' + k, vars);
  }

  async load() {
    this.loading = true;
    try {
      const r = await api('GET', '/marketplace/admin/courses');
      this.courses = r.data ?? [];
    } catch (e) {
      console.warn('[marketplace admin] courses load failed:', e);
      this.courses = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async openCourse(id: number) {
    this.detailLoading = true;
    this.selected = null;
    m.redraw();
    try {
      const r = await api('GET', `/marketplace/admin/courses/${id}`);
      this.selected = r.data;
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('load_failed'));
    } finally {
      this.detailLoading = false;
      m.redraw();
    }
  }

  closeCourse() {
    this.selected = null;
    this.newLesson = { title: '', source: 'embed', video_url: '', is_preview: false };
    this.load();
  }

  async createCourse() {
    const title = this.draftTitle.trim();
    if (!title) {
      app.alerts.show({ type: 'error' }, this.t('title_required'));
      return;
    }
    try {
      const r = await api('POST', '/marketplace/admin/courses', { title });
      this.draftTitle = '';
      await this.load();
      if (r?.data?.id) this.openCourse(r.data.id);
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    }
  }

  async saveCourse() {
    if (!this.selected) return;
    const c = this.selected;
    try {
      await api('PATCH', `/marketplace/admin/courses/${c.id}`, {
        title: c.title,
        overview: c.overview,
        intro_video_url: c.intro_video_url,
        active: c.active,
        unlock_threshold_pct: c.unlock_threshold_pct,
        heartbeat_interval: c.heartbeat_interval,
      });
      app.alerts.show({ type: 'success' }, this.t('saved'));
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    }
  }

  async deleteCourse(id: number) {
    if (!confirm(this.t('confirm_delete_course') as unknown as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/courses/${id}`);
      this.selected = null;
      this.load();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('delete_failed'));
    }
  }

  async createProduct() {
    if (!this.selected || this.creatingProduct) return;
    this.creatingProduct = true;
    m.redraw();
    try {
      const price = this.newProductPrice.trim() ? Number(this.newProductPrice) : 0;
      await api('POST', `/marketplace/admin/courses/${this.selected.id}/product`, { price });
      this.newProductPrice = '';
      app.alerts.show({ type: 'success' }, this.t('product_created'));
      this.openCourse(this.selected.id);
    } catch (e: any) {
      const code = e?.response?.error || 'save_failed';
      app.alerts.show({ type: 'error' }, this.t('err_' + code, { fallback: this.t('save_failed') }));
    } finally {
      this.creatingProduct = false;
      m.redraw();
    }
  }

  async addLesson() {
    if (!this.selected || !this.newLesson.title) return;
    try {
      await api('POST', `/marketplace/admin/courses/${this.selected.id}/lessons`, {
        title: this.newLesson.title,
        source: this.newLesson.source,
        video_url: this.newLesson.video_url,
        is_preview: this.newLesson.is_preview,
      });
      this.newLesson = { title: '', source: 'embed', video_url: '', is_preview: false };
      this.openCourse(this.selected.id);
    } catch (e: any) {
      const code = e?.response?.error || 'save_failed';
      app.alerts.show({ type: 'error' }, this.t('err_' + code, { fallback: this.t('save_failed') }));
    }
  }

  async saveLesson(lesson: Lesson) {
    if (!this.selected) return;
    try {
      await api('PATCH', `/marketplace/admin/courses/${this.selected.id}/lessons/${lesson.id}`, {
        title: lesson.title,
        description: lesson.description,
        position: lesson.position,
        source: lesson.source,
        video_url: lesson.video_url,
        is_preview: lesson.is_preview,
        duration_seconds: lesson.duration_seconds,
      });
      app.alerts.show({ type: 'success' }, this.t('saved'));
    } catch (e: any) {
      const code = e?.response?.error || 'save_failed';
      app.alerts.show({ type: 'error' }, this.t('err_' + code, { fallback: this.t('save_failed') }));
    }
  }

  async deleteLesson(lesson: Lesson) {
    if (!this.selected) return;
    if (!confirm(this.t('confirm_delete_lesson') as unknown as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/courses/${this.selected.id}/lessons/${lesson.id}`);
      this.openCourse(this.selected.id);
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('delete_failed'));
    }
  }

  uploadVideo(lesson: Lesson, file: File, durationSeconds: number) {
    if (!this.selected) return;
    this.uploadingFor = lesson.id;
    this.uploadProgress = 0;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('duration_seconds', String(Math.round(durationSeconds || lesson.duration_seconds || 0)));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', app.forum.attribute('apiUrl') + `/marketplace/admin/courses/${this.selected.id}/lessons/${lesson.id}/video`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-CSRF-Token', app.session.csrfToken);
    xhr.upload.onprogress = (e: ProgressEvent) => {
      if (e.lengthComputable) {
        this.uploadProgress = Math.round((e.loaded / e.total) * 100);
        m.redraw();
      }
    };
    xhr.onload = () => {
      this.uploadingFor = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        app.alerts.show({ type: 'success' }, this.t('video_uploaded'));
        if (this.selected) this.openCourse(this.selected.id);
      } else {
        app.alerts.show({ type: 'error' }, this.t('video_upload_failed'));
        m.redraw();
      }
    };
    xhr.onerror = () => {
      this.uploadingFor = null;
      app.alerts.show({ type: 'error' }, this.t('video_upload_failed'));
      m.redraw();
    };
    xhr.send(fd);
  }

  async deleteVideo(lesson: Lesson) {
    if (!this.selected) return;
    if (!confirm(this.t('remove_video_confirm') as unknown as string)) return;
    this.removingVideoFor = lesson.id;
    m.redraw();
    try {
      await app.request({
        method: 'DELETE',
        url: app.forum.attribute('apiUrl') + `/marketplace/admin/courses/${this.selected.id}/lessons/${lesson.id}/video`,
      });
      lesson.has_file = false;
      lesson.original_filename = null;
      app.alerts.show({ type: 'success' }, this.t('video_removed'));
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('video_remove_failed'));
    } finally {
      this.removingVideoFor = null;
      m.redraw();
    }
  }

  onPickVideo(lesson: Lesson, e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    /* Lê a duração real do vídeo no browser antes de enviar, para o
       gating saber quantos segundos contam como conclusão. */
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const duration = probe.duration && isFinite(probe.duration) ? probe.duration : 0;
      URL.revokeObjectURL(url);
      this.uploadVideo(lesson, file, duration);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      this.uploadVideo(lesson, file, 0);
    };
    probe.src = url;
  }

  view() {
    if (this.selected || this.detailLoading) return this.renderDetail();
    return this.renderList();
  }

  renderList() {
    return (
      <>
        <h2>{this.t('title')}</h2>
        <p className="MarketplaceAdmin-help">{this.t('intro')}</p>

        <div className="MarketplaceAdmin-newCategory">
          <input
            className="FormControl"
            placeholder={this.t('new_course_title') as unknown as string}
            value={this.draftTitle}
            oninput={(e: InputEvent) => (this.draftTitle = (e.target as HTMLInputElement).value)}
          />
          <Button className="Button Button--primary" icon="fas fa-plus" disabled={!this.draftTitle.trim()} onclick={() => this.createCourse()}>
            {this.t('create')}
          </Button>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.courses.length === 0 ? (
          <p className="MarketplaceAdmin-empty">{this.t('empty')}</p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{this.t('col_title')}</th>
                <th>{this.t('col_lessons')}</th>
                <th>{this.t('col_products')}</th>
                <th>{this.t('col_active')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.courses.map((c) => (
                <tr key={c.id}>
                  <td>{c.id}</td>
                  <td>{c.title}</td>
                  <td>{c.lesson_count}</td>
                  <td>{c.product_count}</td>
                  <td>{c.active ? <i className="fas fa-check" /> : <i className="fas fa-times" />}</td>
                  <td>
                    <Button className="Button Button--icon" icon="fas fa-edit" onclick={() => this.openCourse(c.id)} />
                    <Button className="Button Button--icon" icon="fas fa-trash" onclick={() => this.deleteCourse(c.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }

  renderDetail() {
    if (this.detailLoading || !this.selected) return <Skeleton variant="table" rows={6} />;
    const c = this.selected;
    return (
      <>
        <div className="MarketplaceAdmin-header">
          <Button className="Button" icon="fas fa-arrow-left" onclick={() => this.closeCourse()}>
            {this.t('back')}
          </Button>
          <h2>{c.title}</h2>
        </div>

        <div className="MarketplaceAdmin-formGrid">
          <label>
            {this.t('field_title')}
            <input className="FormControl" value={c.title} oninput={(e: InputEvent) => (c.title = (e.target as HTMLInputElement).value)} />
          </label>
          <label>
            {this.t('field_intro_video')}
            <input
              className="FormControl"
              value={c.intro_video_url || ''}
              oninput={(e: InputEvent) => (c.intro_video_url = (e.target as HTMLInputElement).value)}
            />
          </label>
          <label className="MarketplaceAdmin-fullRow">
            {this.t('field_overview')}
            <textarea
              className="FormControl"
              rows={3}
              value={c.overview || ''}
              oninput={(e: InputEvent) => (c.overview = (e.target as HTMLTextAreaElement).value)}
            />
          </label>
          <label>
            {this.t('field_unlock_threshold')}
            <input
              className="FormControl"
              type="number"
              min="1"
              max="100"
              value={c.unlock_threshold_pct}
              oninput={(e: InputEvent) => (c.unlock_threshold_pct = Number((e.target as HTMLInputElement).value))}
            />
          </label>
          <label>
            {this.t('field_heartbeat')}
            <input
              className="FormControl"
              type="number"
              min="1"
              max="120"
              value={c.heartbeat_interval}
              oninput={(e: InputEvent) => (c.heartbeat_interval = Number((e.target as HTMLInputElement).value))}
            />
          </label>
          <label className="MarketplaceAdmin-checkbox">
            <input type="checkbox" checked={c.active} onchange={(e: Event) => (c.active = (e.target as HTMLInputElement).checked)} />
            {this.t('field_active')}
          </label>
        </div>

        <div className="MarketplaceAdmin-actions">
          <Button className="Button Button--primary" icon="fas fa-save" onclick={() => this.saveCourse()}>
            {this.t('save_course')}
          </Button>
        </div>

        <div className="MarketplaceAdmin-sellBox">
          <h4>{this.t('sell_title')}</h4>
          {c.products.length > 0 ? (
            <div className="MarketplaceAdmin-note">
              <i className="fas fa-check-circle" />
              <span>{this.t('linked_products', { names: c.products.map((p) => p.name).join(', ') })}</span>
            </div>
          ) : (
            <>
              <div className="MarketplaceAdmin-note MarketplaceAdmin-note--warn">
                <i className="fas fa-exclamation-triangle" />
                <span>{this.t('no_linked_products')}</span>
              </div>
              <div className="MarketplaceAdmin-uploadRow">
                <input
                  className="FormControl"
                  type="number"
                  min="0"
                  step="0.01"
                  style={{ maxWidth: 160 }}
                  placeholder={this.t('product_price') as unknown as string}
                  value={this.newProductPrice}
                  oninput={(e: InputEvent) => (this.newProductPrice = (e.target as HTMLInputElement).value)}
                />
                <Button className="Button Button--primary" icon="fas fa-store" loading={this.creatingProduct} onclick={() => this.createProduct()}>
                  {this.t('create_product')}
                </Button>
              </div>
            </>
          )}
        </div>

        <div className="MarketplaceAdmin-note MarketplaceAdmin-note--warn">
          <i className="fas fa-exclamation-triangle" />
          <span>{this.t('embed_warning')}</span>
        </div>

        <h3>{this.t('lessons')}</h3>
        {c.lessons.length === 0 ? (
          <p className="MarketplaceAdmin-empty">{this.t('no_lessons')}</p>
        ) : (
          <div className="MarketplaceAdmin-lessons">{c.lessons.map((l) => this.renderLessonRow(l))}</div>
        )}

        <h4>{this.t('add_lesson')}</h4>
        <div className="MarketplaceAdmin-newCategory">
          <input
            className="FormControl"
            placeholder={this.t('lesson_title') as unknown as string}
            value={this.newLesson.title || ''}
            oninput={(e: InputEvent) => (this.newLesson.title = (e.target as HTMLInputElement).value)}
          />
          <select
            className="FormControl"
            value={this.newLesson.source}
            onchange={(e: Event) => (this.newLesson.source = (e.target as HTMLSelectElement).value)}
          >
            <option value="embed">{this.t('source_embed')}</option>
            <option value="upload">{this.t('source_upload')}</option>
          </select>
          {this.newLesson.source === 'embed' && (
            <input
              className="FormControl"
              placeholder={this.t('video_url') as unknown as string}
              value={this.newLesson.video_url || ''}
              oninput={(e: InputEvent) => (this.newLesson.video_url = (e.target as HTMLInputElement).value)}
            />
          )}
          <Button className="Button Button--primary" icon="fas fa-plus" onclick={() => this.addLesson()}>
            {this.t('add')}
          </Button>
        </div>
      </>
    );
  }

  renderLessonRow(l: Lesson) {
    return (
      <div className="MarketplaceAdmin-lessonRow" key={l.id}>
        <div className="MarketplaceAdmin-lessonGrid">
          <label>
            {this.t('lesson_position')}
            <input
              className="FormControl"
              type="number"
              value={l.position}
              oninput={(e: InputEvent) => (l.position = Number((e.target as HTMLInputElement).value))}
            />
          </label>
          <label className="MarketplaceAdmin-fullRow">
            {this.t('lesson_title')}
            <input className="FormControl" value={l.title} oninput={(e: InputEvent) => (l.title = (e.target as HTMLInputElement).value)} />
          </label>
          <label>
            {this.t('lesson_source')}
            <select className="FormControl" value={l.source} onchange={(e: Event) => (l.source = (e.target as HTMLSelectElement).value)}>
              <option value="embed">{this.t('source_embed')}</option>
              <option value="upload">{this.t('source_upload')}</option>
            </select>
          </label>
          {l.source === 'embed' ? (
            <label className="MarketplaceAdmin-fullRow">
              {this.t('video_url')}
              <input
                className="FormControl"
                value={l.video_url || ''}
                oninput={(e: InputEvent) => (l.video_url = (e.target as HTMLInputElement).value)}
              />
            </label>
          ) : (
            <label className="MarketplaceAdmin-fullRow">
              {this.t('video_file')}
              <div className="MarketplaceAdmin-uploadRow">
                <span>{l.has_file ? l.original_filename || this.t('has_file') : this.t('no_file')}</span>
                <input type="file" accept="video/mp4,video/webm" onchange={(e: Event) => this.onPickVideo(l, e)} />
                {this.uploadingFor === l.id && <span className="MarketplaceAdmin-progress">{this.uploadProgress}%</span>}
                {l.has_file && (
                  <Button
                    className="Button Button--danger Button--small"
                    icon="fas fa-trash"
                    loading={this.removingVideoFor === l.id}
                    onclick={() => this.deleteVideo(l)}
                  >
                    {this.t('remove_video')}
                  </Button>
                )}
              </div>
            </label>
          )}
          <label>
            {this.t('lesson_duration')}
            <input
              className="FormControl"
              type="number"
              value={l.duration_seconds}
              oninput={(e: InputEvent) => (l.duration_seconds = Number((e.target as HTMLInputElement).value))}
            />
          </label>
          <label className="MarketplaceAdmin-checkbox">
            <input type="checkbox" checked={l.is_preview} onchange={(e: Event) => (l.is_preview = (e.target as HTMLInputElement).checked)} />
            {this.t('lesson_preview')}
          </label>
        </div>
        <div className="MarketplaceAdmin-lessonActions">
          <Button className="Button Button--icon" icon="fas fa-save" onclick={() => this.saveLesson(l)} />
          <Button className="Button Button--icon" icon="fas fa-trash" onclick={() => this.deleteLesson(l)} />
        </div>
      </div>
    );
  }
}
