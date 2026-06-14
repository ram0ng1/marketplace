import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';

declare const m: any;

type BookDetail = {
  id: number;
  title: string;
  slug?: string | null;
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

const FORMATS = ['ebook', 'pdf', 'epub', 'audiobook'];

/**
 * Admin de livros: lista o catálogo e edita os metadados. A venda é um
 * produto digital ligado ao livro ("Criar produto"); o arquivo (PDF/epub) é
 * enviado depois na aba Produtos, reusando o upload seguro existente.
 */
export default class BooksView {
  books: any[] = [];
  loading = true;
  selected: BookDetail | null = null;
  draftTitle = '';
  newProductPrice = '';
  creatingProduct = false;

  oninit() {
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.books.' + k, vars);
  }

  async load() {
    this.loading = true;
    try {
      const r = await api('GET', '/marketplace/admin/books');
      this.books = r.data ?? [];
    } catch (e) {
      this.books = [];
      app.alerts.show({ type: 'error' }, this.t('load_failed'));
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async openBook(id: number) {
    const found = this.books.find((b) => b.id === id);
    // O list já traz o resumo; para edição completa recarregamos via list e
    // abrimos com os campos disponíveis (o save aceita patch parcial).
    this.selected = {
      id,
      title: found?.title ?? '',
      authors: found?.authors ?? '',
      format: found?.format ?? 'ebook',
      active: found?.active ?? true,
    } as BookDetail;
    m.redraw();
  }

  closeBook() {
    this.selected = null;
    this.newProductPrice = '';
    this.load();
  }

  async createBook() {
    const title = this.draftTitle.trim();
    if (!title) {
      app.alerts.show({ type: 'error' }, this.t('title_required'));
      return;
    }
    try {
      const r = await api('POST', '/marketplace/admin/books', { title });
      this.draftTitle = '';
      await this.load();
      if (r?.data?.id) this.openBook(r.data.id);
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    }
  }

  async saveBook() {
    if (!this.selected) return;
    const b = this.selected;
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
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    }
  }

  async deleteBook(id: number) {
    if (!confirm(this.t('confirm_delete') as unknown as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/books/${id}`);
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
      await api('POST', `/marketplace/admin/books/${this.selected.id}/product`, { price });
      app.alerts.show({ type: 'success' }, this.t('product_created'));
      this.newProductPrice = '';
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    } finally {
      this.creatingProduct = false;
      m.redraw();
    }
  }

  view() {
    if (this.selected) return this.renderDetail();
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
            placeholder={this.t('new_book_title') as unknown as string}
            value={this.draftTitle}
            oninput={(e: InputEvent) => (this.draftTitle = (e.target as HTMLInputElement).value)}
          />
          <Button className="Button Button--primary" icon="fas fa-plus" disabled={!this.draftTitle.trim()} onclick={() => this.createBook()}>
            {this.t('create')}
          </Button>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.books.length === 0 ? (
          <p className="MarketplaceAdmin-empty">{this.t('empty')}</p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('col_title')}</th>
                <th>{this.t('col_authors')}</th>
                <th>{this.t('col_format')}</th>
                <th>{this.t('col_products')}</th>
                <th>{this.t('col_active')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.books.map((b) => (
                <tr key={b.id}>
                  <td>{b.title}</td>
                  <td>{b.authors || '-'}</td>
                  <td>{b.format}</td>
                  <td>{b.product_count}</td>
                  <td>{b.active ? <i className="fas fa-check" /> : <i className="fas fa-times" />}</td>
                  <td>
                    <Button className="Button Button--icon" icon="fas fa-edit" onclick={() => this.openBook(b.id)} />
                    <Button className="Button Button--icon" icon="fas fa-trash" onclick={() => this.deleteBook(b.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }

  field(label: string, key: keyof BookDetail, type = 'text') {
    const b = this.selected as BookDetail;
    return (
      <label>
        {this.t(label)}
        <input
          className="FormControl"
          type={type}
          value={(b[key] as any) ?? ''}
          oninput={(e: InputEvent) => ((this.selected as any)[key] = (e.target as HTMLInputElement).value)}
        />
      </label>
    );
  }

  renderDetail() {
    const b = this.selected as BookDetail;
    return (
      <>
        <div className="MarketplaceAdmin-header">
          <Button className="Button" icon="fas fa-arrow-left" onclick={() => this.closeBook()}>
            {this.t('back')}
          </Button>
          <h2>{b.title}</h2>
        </div>

        <div className="MarketplaceAdmin-formGrid">
          {this.field('field_title', 'title')}
          {this.field('field_authors', 'authors')}
          <label>
            {this.t('field_format')}
            <select className="FormControl" value={b.format} onchange={(e: Event) => (b.format = (e.target as HTMLSelectElement).value)}>
              {FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          {this.field('field_language', 'language')}
          {this.field('field_isbn', 'isbn')}
          {this.field('field_publisher', 'publisher')}
          {this.field('field_year', 'year', 'number')}
          {this.field('field_edition', 'edition')}
          {this.field('field_page_count', 'page_count', 'number')}
          {this.field('field_cover_image', 'cover_image')}
          {this.field('field_sample_url', 'sample_url')}
          <label className="MarketplaceAdmin-fullRow">
            {this.t('field_overview')}
            <textarea
              className="FormControl"
              rows={3}
              value={b.overview || ''}
              oninput={(e: InputEvent) => (b.overview = (e.target as HTMLTextAreaElement).value)}
            />
          </label>
          <label className="MarketplaceAdmin-checkbox">
            <input type="checkbox" checked={b.active} onchange={(e: Event) => (b.active = (e.target as HTMLInputElement).checked)} />
            {this.t('field_active')}
          </label>
        </div>

        <div className="MarketplaceAdmin-actions">
          <Button className="Button Button--primary" icon="fas fa-save" onclick={() => this.saveBook()}>
            {this.t('save')}
          </Button>
        </div>

        <div className="MarketplaceAdmin-sellBox">
          <h4>{this.t('sell_title')}</h4>
          <p className="MarketplaceAdmin-note">{this.t('sell_hint')}</p>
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
            <Button className="Button Button--primary" icon="fas fa-book" loading={this.creatingProduct} onclick={() => this.createProduct()}>
              {this.t('create_product')}
            </Button>
          </div>
        </div>
      </>
    );
  }
}
