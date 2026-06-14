import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';
import BookFormModal from '../BookFormModal';

declare const m: any;

/**
 * Admin de livros: lista o catálogo e abre o BookFormModal para editar os
 * metadados. A venda é um produto digital ligado ao livro ("Criar produto",
 * dentro do modal); o arquivo (PDF/epub) é enviado depois na aba Produtos,
 * reusando o upload seguro existente.
 */
export default class BooksView {
  books: any[] = [];
  loading = true;
  draftTitle = '';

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

  openBook(book: { id: number; title?: string; authors?: string | null; format?: string | null; active?: boolean }) {
    app.modal.show(BookFormModal as any, {
      book,
      onSaved: () => this.load(),
    });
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
      if (r?.data?.id) this.openBook({ id: r.data.id, title, format: 'ebook', active: true });
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    }
  }

  async deleteBook(id: number) {
    if (!confirm(this.t('confirm_delete') as unknown as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/books/${id}`);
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
                    <Button className="Button Button--icon" icon="fas fa-edit" onclick={() => this.openBook(b)} />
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
}
