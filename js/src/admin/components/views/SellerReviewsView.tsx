import app from 'flarum/admin/app';
import { api } from '../../../common/utils/api';

declare const m: any;

type Review = {
  id: number;
  rating: number;
  body: string | null;
  approved: boolean;
  created_at: string | null;
  seller: { id: number; store_name: string; store_slug: string } | null;
  author: { username: string; display_name: string } | null;
};

/**
 * Moderação das avaliações de vendedores: aprova/recusa/exclui. Só as aprovadas
 * aparecem na loja. Filtra por pendentes/aprovadas.
 */
export default class SellerReviewsView {
  attrs!: { page: any };
  loading = true;
  reviews: Review[] = [];
  status: 'pending' | 'approved' = 'pending';

  oninit(vnode: { attrs: { page: any } }) {
    this.attrs = vnode.attrs;
    this.load();
  }

  t(k: string, fallback: string) {
    return (app.translator.trans('ramon-marketplace.admin.seller_reviews.' + k) as unknown as string) || fallback;
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/admin/seller-reviews?status=' + this.status);
      this.reviews = r.data ?? [];
    } catch {
      this.reviews = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async setApproved(rev: Review, approved: boolean) {
    try {
      await api('PATCH', '/marketplace/admin/seller-reviews/' + rev.id, { approved });
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('action_failed', 'Falha na ação.'));
    }
  }

  async remove(rev: Review) {
    if (!window.confirm(this.t('confirm_delete', 'Excluir esta avaliação?'))) return;
    try {
      await api('DELETE', '/marketplace/admin/seller-reviews/' + rev.id);
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('action_failed', 'Falha na ação.'));
    }
  }

  view() {
    return (
      <div className="MarketplaceAdmin-section MpAdminReviews">
        <div className="MarketplaceAdmin-pageHead">
          <div>
            <h2>{this.t('title', 'Avaliações de vendedores')}</h2>
            <p className="MarketplaceAdmin-help">
              {this.t('hint', 'Aprove ou recuse as avaliações. Só as aprovadas aparecem na loja; podem ser positivas ou negativas.')}
            </p>
          </div>
        </div>

        <div className="MpAdminReviews-tabs">
          {(['pending', 'approved'] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={'MarketplaceChip ' + (this.status === s ? 'active' : '')}
              onclick={() => {
                if (this.status === s) return;
                this.status = s;
                this.load();
              }}
            >
              {this.t('tab_' + s, s === 'pending' ? 'Pendentes' : 'Aprovadas')}
            </button>
          ))}
        </div>

        {this.loading ? (
          <p className="MarketplaceAdmin-empty">…</p>
        ) : this.reviews.length === 0 ? (
          <p className="MarketplaceAdmin-empty">{this.t('empty', 'Nenhuma avaliação aqui.')}</p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('col_seller', 'Loja')}</th>
                <th>{this.t('col_author', 'Autor')}</th>
                <th>{this.t('col_rating', 'Nota')}</th>
                <th>{this.t('col_body', 'Comentário')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.reviews.map((r) => (
                <tr key={r.id}>
                  <td>{r.seller?.store_name || '-'}</td>
                  <td>{r.author?.display_name || r.author?.username || '-'}</td>
                  <td>
                    <span className="MarketplaceStars">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <i key={n} className={'fas fa-star ' + (r.rating >= n ? 'active' : '')} />
                      ))}
                    </span>
                  </td>
                  <td>{r.body || <em style={{ color: 'var(--mp-muted)' }}>—</em>}</td>
                  <td className="MarketplaceAdmin-rowActions">
                    {!r.approved ? (
                      <button type="button" className="Button Button--primary Button--small" onclick={() => this.setApproved(r, true)}>
                        <i className="fas fa-check" /> {this.t('approve', 'Aprovar')}
                      </button>
                    ) : (
                      <button type="button" className="Button Button--small" onclick={() => this.setApproved(r, false)}>
                        <i className="fas fa-eye-slash" /> {this.t('unapprove', 'Despublicar')}
                      </button>
                    )}
                    <button type="button" className="Button Button--small" title={this.t('delete', 'Excluir')} onclick={() => this.remove(r)}>
                      <i className="fas fa-trash" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  }
}
