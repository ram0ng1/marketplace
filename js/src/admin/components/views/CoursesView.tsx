import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';
import CourseFormModal from '../CourseFormModal';

declare const m: any;

/**
 * Admin de cursos: lista todos os cursos e abre o CourseFormModal para editar
 * metadados e aulas (embed ou vídeo self-hosted). A venda é configurada
 * ligando um produto ao curso, dentro do modal.
 */
export default class CoursesView {
  courses: any[] = [];
  loading = true;
  draftTitle = '';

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

  openCourse(id: number) {
    app.modal.show(CourseFormModal as any, {
      courseId: id,
      onSaved: () => this.load(),
    });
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

  async deleteCourse(id: number) {
    if (!confirm(this.t('confirm_delete_course') as unknown as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/courses/${id}`);
      this.load();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('delete_failed'));
    }
  }

  view() {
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
}
