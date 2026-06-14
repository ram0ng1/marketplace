import app from 'flarum/admin/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';

declare const m: any;

type BookDetail = {
  id: number;
  title: string;
  authors?: string | null;
  isbn?: string | null;
  language?: string | null;
  format: string;
  publisher?: string | null;
  year?: number | null;
  edition?: string | null;
  cover_image?: string | null;
  sample_url?: string | null;
  page_count?: number | null;
  overview?: string | null;
  active: boolean;
};

interface Attrs extends IInternalModalAttrs {
  book: { id: number; title?: string; authors?: string | null; format?: string | null; active?: boolean };
  onSaved: () => void;
}

const FORMATS = ['ebook', 'pdf', 'epub', 'audiobook'];

/**
 * Modal de edição de livro. Carrega os metadados do livro selecionado e
 * expõe a venda (criar produto digital ligado). O arquivo (PDF/epub) é
 * enviado depois na aba Produtos, reusando o upload seguro existente.
 */
export default class BookFormModal extends Modal<Attrs> {
  form: BookDetail = {
    id: 0,
    title: '',
    authors: '',
    isbn: '',
    language: '',
    format: 'ebook',
    publisher: '',
    year: null,
    edition: '',
    cover_image: '',
    sample_url: '',
    page_count: null,
    overview: '',
    active: true,
  };
  saving = false;
  newProductPrice = '';
  creatingProduct = false;

  oninit(vnode: Mithril.Vnode<Attrs, this>) {
    super.oninit(vnode);
    const b = this.attrs.book;
    this.form.id = b.id;
    this.form.title = b.title ?? '';
    this.form.authors = b.authors ?? '';
    this.form.format = b.format ?? 'ebook';
    this.form.active = b.active ?? true;
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.books.' + k, vars);
  }

  className() {
    return 'Modal--medium MpAdminModal MpAdminModal--md BookFormModal';
  }

  title() {
    return this.t('edit') || (this.t('save') as unknown as string);
  }

  content() {
    const b = this.form;
    return (
      <div className="MpAdminModal-inner">
        <div className="Modal-body">
          <div className="MpForm">
            <div className="MpForm-row2">
              {this.field('field_title', 'title')}
              {this.field('field_authors', 'authors')}
            </div>

            <div className="MpForm-row2">
              <div className="MpForm-field">
                <label>{this.t('field_format')}</label>
                <select className="FormControl" value={b.format} onchange={(e: Event) => (b.format = (e.target as HTMLSelectElement).value)}>
                  {FORMATS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              {this.field('field_language', 'language')}
            </div>

            <div className="MpForm-row2">
              {this.field('field_isbn', 'isbn')}
              {this.field('field_publisher', 'publisher')}
            </div>

            <div className="MpForm-row3">
              {this.field('field_year', 'year', 'number')}
              {this.field('field_edition', 'edition')}
              {this.field('field_page_count', 'page_count', 'number')}
            </div>

            <div className="MpForm-row2">
              {this.field('field_cover_image', 'cover_image')}
              {this.field('field_sample_url', 'sample_url')}
            </div>

            <div className="MpForm-field">
              <label>{this.t('field_overview')}</label>
              <textarea
                className="FormControl"
                rows={3}
                value={b.overview || ''}
                oninput={(e: InputEvent) => (b.overview = (e.target as HTMLTextAreaElement).value)}
              />
            </div>

            <label className="MpToggle">
              <input type="checkbox" checked={b.active} onchange={(e: Event) => (b.active = (e.target as HTMLInputElement).checked)} />
              <span className="MpToggle-track" />
              <span className="MpToggle-label">{this.t('field_active')}</span>
            </label>

            <div className="MpForm-section">
              <span className="MpForm-sectionTitle">{this.t('sell_title')}</span>
              <p className="MpForm-sectionHint">{this.t('sell_hint')}</p>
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
                  <Button className="Button" icon="fas fa-book" loading={this.creatingProduct} onclick={() => this.createProduct()}>
                    {this.t('create_product')}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="MpAdminModal-footer">
          <Button className="Button" onclick={() => this.hide()}>
            {app.translator.trans('ramon-marketplace.admin.books.back') || 'Cancelar'}
          </Button>
          <Button className="Button Button--primary" icon="fas fa-save" loading={this.saving} onclick={() => this.save()}>
            {this.t('save')}
          </Button>
        </div>
      </div>
    );
  }

  field(label: string, key: keyof BookDetail, type = 'text') {
    const b = this.form;
    return (
      <div className="MpForm-field">
        <label>{this.t(label)}</label>
        <input
          className="FormControl"
          type={type}
          value={(b[key] as any) ?? ''}
          oninput={(e: InputEvent) => ((this.form as any)[key] = (e.target as HTMLInputElement).value)}
        />
      </div>
    );
  }

  onsubmit(e: Event) {
    e.preventDefault();
    this.save();
  }

  async save() {
    if (this.saving) return;
    this.saving = true;
    m.redraw();
    const b = this.form;
    try {
      await api('PATCH', `/marketplace/admin/books/${b.id}`, {
        title: b.title,
        authors: b.authors,
        isbn: b.isbn,
        language: b.language,
        format: b.format,
        publisher: b.publisher,
        year: b.year,
        edition: b.edition,
        cover_image: b.cover_image,
        sample_url: b.sample_url,
        page_count: b.page_count,
        overview: b.overview,
        active: b.active,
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
    if (this.creatingProduct) return;
    this.creatingProduct = true;
    m.redraw();
    try {
      const price = this.newProductPrice.trim() ? Number(this.newProductPrice) : 0;
      await api('POST', `/marketplace/admin/books/${this.form.id}/product`, { price });
      app.alerts.show({ type: 'success' }, this.t('product_created'));
      this.newProductPrice = '';
      this.attrs.onSaved();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    } finally {
      this.creatingProduct = false;
      m.redraw();
    }
  }
}
