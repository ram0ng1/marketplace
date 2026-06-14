import app from 'flarum/admin/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';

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

interface Attrs extends IInternalModalAttrs {
  courseId: number;
  onSaved: () => void;
}

/**
 * Modal de edição de curso: carrega os metadados completos e as aulas (embed
 * ou vídeo self-hosted) do curso selecionado. A venda é configurada ligando
 * um produto ao curso (botão "Criar produto"). Salvar metadados, aulas e
 * upload de vídeo reusam os mesmos endpoints da tela antiga.
 */
export default class CourseFormModal extends Modal<Attrs> {
  course: CourseDetail | null = null;
  loadingDetail = true;
  saving = false;
  newLesson: Partial<Lesson> = { title: '', source: 'embed', video_url: '', is_preview: false };
  uploadingFor: number | null = null;
  uploadProgress = 0;
  removingVideoFor: number | null = null;
  newProductPrice = '';
  creatingProduct = false;

  oninit(vnode: Mithril.Vnode<Attrs, this>) {
    super.oninit(vnode);
    this.loadDetail();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.courses.' + k, vars);
  }

  className() {
    return 'Modal--large MpAdminModal MpAdminModal--lg CourseFormModal';
  }

  title() {
    return this.course ? this.course.title : (this.t('edit') as unknown as string) || (this.t('save_course') as unknown as string);
  }

  async loadDetail() {
    this.loadingDetail = true;
    try {
      const r = await api('GET', `/marketplace/admin/courses/${this.attrs.courseId}`);
      this.course = r.data;
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('load_failed'));
      this.hide();
    } finally {
      this.loadingDetail = false;
      m.redraw();
    }
  }

  content() {
    if (this.loadingDetail || !this.course) {
      return (
        <div className="Modal-body" style={{ textAlign: 'center', padding: '48px' }}>
          <LoadingIndicator />
        </div>
      );
    }

    const c = this.course;
    return (
      <div className="MpAdminModal-inner">
        <div className="Modal-body">
          <div className="MpForm">
            <div className="MpForm-field">
              <label>{this.t('field_title')}</label>
              <input className="FormControl" value={c.title} oninput={(e: InputEvent) => (c.title = (e.target as HTMLInputElement).value)} />
            </div>

            <div className="MpForm-field">
              <label>{this.t('field_intro_video')}</label>
              <input
                className="FormControl"
                value={c.intro_video_url || ''}
                oninput={(e: InputEvent) => (c.intro_video_url = (e.target as HTMLInputElement).value)}
              />
            </div>

            <div className="MpForm-field">
              <label>{this.t('field_overview')}</label>
              <textarea
                className="FormControl"
                rows={3}
                value={c.overview || ''}
                oninput={(e: InputEvent) => (c.overview = (e.target as HTMLTextAreaElement).value)}
              />
            </div>

            <div className="MpForm-row2">
              <div className="MpForm-field">
                <label>{this.t('field_unlock_threshold')}</label>
                <input
                  className="FormControl"
                  type="number"
                  min="1"
                  max="100"
                  value={c.unlock_threshold_pct}
                  oninput={(e: InputEvent) => (c.unlock_threshold_pct = Number((e.target as HTMLInputElement).value))}
                />
              </div>
              <div className="MpForm-field">
                <label>{this.t('field_heartbeat')}</label>
                <input
                  className="FormControl"
                  type="number"
                  min="1"
                  max="120"
                  value={c.heartbeat_interval}
                  oninput={(e: InputEvent) => (c.heartbeat_interval = Number((e.target as HTMLInputElement).value))}
                />
              </div>
            </div>

            <label className="MpToggle">
              <input type="checkbox" checked={c.active} onchange={(e: Event) => (c.active = (e.target as HTMLInputElement).checked)} />
              <span className="MpToggle-track" />
              <span className="MpToggle-label">{this.t('field_active')}</span>
            </label>

            <div className="MpForm-section">
              <span className="MpForm-sectionTitle">{this.t('sell_title')}</span>
              {c.products.length > 0 ? (
                <p className="MpForm-hint">
                  <i className="fas fa-check-circle" style={{ color: 'var(--mp-success)' }} />{' '}
                  {this.t('linked_products', { names: c.products.map((p) => p.name).join(', ') })}
                </p>
              ) : (
                <>
                  <p className="MpForm-sectionHint">{this.t('no_linked_products')}</p>
                  <div className="MpForm-row2">
                    <div className="MpForm-field">
                      <label>{this.t('product_price')}</label>
                      <input
                        className="FormControl"
                        type="number"
                        min="0"
                        step="0.01"
                        value={this.newProductPrice}
                        oninput={(e: InputEvent) => (this.newProductPrice = (e.target as HTMLInputElement).value)}
                      />
                    </div>
                    <div className="MpForm-field" style={{ justifyContent: 'flex-end' }}>
                      <Button className="Button" icon="fas fa-store" loading={this.creatingProduct} onclick={() => this.createProduct()}>
                        {this.t('create_product')}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <p className="MpForm-hint">
              <i className="fas fa-exclamation-triangle" style={{ color: 'var(--mp-warning)' }} /> {this.t('embed_warning')}
            </p>

            <div className="MpForm-section">
              <span className="MpForm-sectionTitle">{this.t('lessons')}</span>
              {c.lessons.length === 0 ? (
                <p className="MpForm-sectionHint">{this.t('no_lessons')}</p>
              ) : (
                <div className="MarketplaceAdmin-lessons">{c.lessons.map((l) => this.renderLessonRow(l))}</div>
              )}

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
            </div>
          </div>
        </div>
        <div className="MpAdminModal-footer">
          <Button className="Button" onclick={() => this.hide()}>
            {this.t('back') || 'Cancelar'}
          </Button>
          <Button className="Button Button--primary" icon="fas fa-save" loading={this.saving} onclick={() => this.save()}>
            {this.t('save_course')}
          </Button>
        </div>
      </div>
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

  onsubmit(e: Event) {
    e.preventDefault();
    this.save();
  }

  async save() {
    if (!this.course || this.saving) return;
    this.saving = true;
    m.redraw();
    const c = this.course;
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
      this.attrs.onSaved();
      this.hide();
    } catch (e) {
      this.saving = false;
      m.redraw();
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    }
  }

  async createProduct() {
    if (!this.course || this.creatingProduct) return;
    this.creatingProduct = true;
    m.redraw();
    try {
      const price = this.newProductPrice.trim() ? Number(this.newProductPrice) : 0;
      await api('POST', `/marketplace/admin/courses/${this.course.id}/product`, { price });
      this.newProductPrice = '';
      app.alerts.show({ type: 'success' }, this.t('product_created'));
      this.attrs.onSaved();
      await this.loadDetail();
    } catch (e: any) {
      const code = e?.response?.error || 'save_failed';
      app.alerts.show({ type: 'error' }, this.t('err_' + code, { fallback: this.t('save_failed') }));
    } finally {
      this.creatingProduct = false;
      m.redraw();
    }
  }

  async addLesson() {
    if (!this.course || !this.newLesson.title) return;
    try {
      await api('POST', `/marketplace/admin/courses/${this.course.id}/lessons`, {
        title: this.newLesson.title,
        source: this.newLesson.source,
        video_url: this.newLesson.video_url,
        is_preview: this.newLesson.is_preview,
      });
      this.newLesson = { title: '', source: 'embed', video_url: '', is_preview: false };
      this.attrs.onSaved();
      await this.loadDetail();
    } catch (e: any) {
      const code = e?.response?.error || 'save_failed';
      app.alerts.show({ type: 'error' }, this.t('err_' + code, { fallback: this.t('save_failed') }));
    }
  }

  async saveLesson(lesson: Lesson) {
    if (!this.course) return;
    try {
      await api('PATCH', `/marketplace/admin/courses/${this.course.id}/lessons/${lesson.id}`, {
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
    if (!this.course) return;
    if (!confirm(this.t('confirm_delete_lesson') as unknown as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/courses/${this.course.id}/lessons/${lesson.id}`);
      await this.loadDetail();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('delete_failed'));
    }
  }

  onPickVideo(lesson: Lesson, e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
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

  uploadVideo(lesson: Lesson, file: File, durationSeconds: number) {
    if (!this.course) return;
    this.uploadingFor = lesson.id;
    this.uploadProgress = 0;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('duration_seconds', String(Math.round(durationSeconds || lesson.duration_seconds || 0)));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', app.forum.attribute('apiUrl') + `/marketplace/admin/courses/${this.course.id}/lessons/${lesson.id}/video`);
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
        this.loadDetail();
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
    if (!this.course) return;
    if (!confirm(this.t('remove_video_confirm') as unknown as string)) return;
    this.removingVideoFor = lesson.id;
    m.redraw();
    try {
      await app.request({
        method: 'DELETE',
        url: app.forum.attribute('apiUrl') + `/marketplace/admin/courses/${this.course.id}/lessons/${lesson.id}/video`,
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
}
