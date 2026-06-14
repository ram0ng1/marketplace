import app from 'flarum/forum/app';
import Component from 'flarum/common/Component';
import Button from 'flarum/common/components/Button';
import humanTime from 'flarum/common/helpers/humanTime';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';
import MpSkeleton from './MpSkeleton';

declare const m: any;

type UserReview = {
  id: string;
  review_id?: number;
  type: 'product' | 'seller' | 'received';
  rating: number;
  body: string | null;
  target_name: string | null;
  target_id?: number | null;
  seller_id?: number | null;
  product_id?: number | null;
  created_at: string | null;
};

/**
 * Aba "Reviews" do perfil: avaliacoes que o usuario ESCREVEU (de produto e de
 * vendedor), separada da pagina de vendedor (que mostra as recebidas). Lista
 * publica das aprovadas, com nota, alvo e data. No proprio perfil, o autor pode
 * editar ou excluir cada avaliacao que escreveu (recebidas nao sao editaveis).
 */
export default class ReviewsProfileSection extends Component {
  loading = false;
  data: UserReview[] | null = null;
  fetchedFor = 0;
  editingId: string | null = null;
  editRating = 5;
  editBody = '';
  saving = false;

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.user_reviews.' + k, vars);
  }

  ensureLoaded(userId: number) {
    if (!userId || this.fetchedFor === userId) return;
    this.fetchedFor = userId;
    this.loading = true;
    this.data = null;
    this.editingId = null;
    api('GET', '/marketplace/users/' + userId + '/reviews')
      .then((r: any) => {
        this.data = r.data ?? [];
      })
      .catch(() => {
        this.data = [];
      })
      .then(() => {
        this.loading = false;
        m.redraw();
      });
  }

  /** O visitante e o dono do perfil (pode gerenciar as proprias avaliacoes)? */
  isOwner(): boolean {
    const user = (this.attrs as any).user;
    const me = app.session.user;
    return !!(me && user && typeof user.id === 'function' && Number(me.id()) === Number(user.id()));
  }

  /** Recebidas sao de outras pessoas: nao editaveis. So produto/vendedor escritas. */
  canManage(r: UserReview): boolean {
    return this.isOwner() && (r.type === 'product' || r.type === 'seller');
  }

  startEdit(r: UserReview) {
    this.editingId = r.id;
    this.editRating = r.rating;
    this.editBody = r.body ?? '';
  }

  cancelEdit() {
    this.editingId = null;
    this.saving = false;
  }

  async saveEdit(r: UserReview) {
    this.saving = true;
    m.redraw();
    try {
      if (r.type === 'product' && r.target_id) {
        await api('POST', `/marketplace/products/${r.target_id}/reviews`, {
          rating: this.editRating,
          comment: this.editBody,
        });
      } else if (r.type === 'seller' && r.seller_id) {
        await api('POST', `/marketplace/sellers/${r.seller_id}/reviews`, {
          rating: this.editRating,
          body: this.editBody,
          product_id: r.product_id ?? null,
        });
      } else {
        throw new Error('unsupported');
      }
      app.alerts.show({ type: 'success' }, this.t('saved'));
      this.editingId = null;
      this.reload();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }

  async deleteReview(r: UserReview) {
    if (!confirm(this.t('confirm_delete') as unknown as string)) return;
    const path = r.type === 'seller' ? `/marketplace/seller-reviews/${r.review_id}` : `/marketplace/reviews/${r.review_id}`;
    try {
      await api('DELETE', path);
      app.alerts.show({ type: 'success' }, this.t('deleted'));
      if (this.editingId === r.id) this.editingId = null;
      this.reload();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('delete_failed'));
    }
  }

  /** Recarrega a lista apos editar/excluir. */
  reload() {
    const user = (this.attrs as any).user;
    if (!user || typeof user.id !== 'function') return;
    this.fetchedFor = 0;
    this.ensureLoaded(Number(user.id()));
  }

  stars(rating: number) {
    return (
      <span className="MpUserReviews-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={'fas fa-star' + (n <= rating ? ' is-on' : '')} />
        ))}
      </span>
    );
  }

  ratePicker() {
    return (
      <span className="MpUserReviews-ratePick">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={'fas fa-star' + (n <= this.editRating ? ' is-on' : '')} onclick={() => (this.editRating = n)} />
        ))}
      </span>
    );
  }

  view() {
    const user = (this.attrs as any).user;
    if (!user || typeof user.id !== 'function') return null;
    this.ensureLoaded(Number(user.id()));

    if (this.loading && !this.data) {
      return (
        <section className="MpUserReviews">
          <MpSkeleton variant="list" />
        </section>
      );
    }
    const items = this.data ?? [];

    return (
      <section className="MpUserReviews">
        <div className="MpUserReviews-head">
          <h4 className="MpUserReviews-title">{this.t('title')}</h4>
          {items.length > 0 && <span className="MpUserReviews-count">{items.length}</span>}
        </div>

        {items.length === 0 ? (
          <p className="MpUserReviews-empty">{this.t('empty')}</p>
        ) : (
          <div className="MpUserReviews-list">{items.map((r) => this.renderReview(r))}</div>
        )}
      </section>
    );
  }

  renderReview(r: UserReview) {
    const icon = r.type === 'product' ? 'fa-box' : r.type === 'received' ? 'fa-inbox' : 'fa-store';
    let target: Mithril.Children;
    if (r.type === 'product' && r.target_id) {
      target = (
        <a href={app.route('marketplace.product', { id: r.target_id })} config={m.route.link}>
          {r.target_name}
        </a>
      );
    } else if (r.type === 'received') {
      target = (
        <span>
          {r.target_name || '?'} <span className="MpUserReviews-tag">{this.t('received_label')}</span>
        </span>
      );
    } else {
      target = <span>{r.target_name || '?'}</span>;
    }

    const editing = this.editingId === r.id;

    return (
      <div className="MpUserReviews-item" key={r.id}>
        <span className={'MpUserReviews-icon MpUserReviews-icon--' + r.type}>
          <i className={'fas ' + icon} />
        </span>
        <div className="MpUserReviews-body">
          <div className="MpUserReviews-top">
            {editing ? this.ratePicker() : this.stars(r.rating)}
            <span className="MpUserReviews-target">{target}</span>
            {r.created_at && <span className="MpUserReviews-date">{humanTime(new Date(r.created_at))}</span>}
            {this.canManage(r) && !editing && (
              <span className="MpUserReviews-actions">
                <button type="button" className="Button Button--link MpUserReviews-action" onclick={() => this.startEdit(r)}>
                  {this.t('edit')}
                </button>
                <button
                  type="button"
                  className="Button Button--link MpUserReviews-action MpUserReviews-action--danger"
                  onclick={() => this.deleteReview(r)}
                >
                  {this.t('delete')}
                </button>
              </span>
            )}
          </div>

          {editing ? (
            <div className="MpUserReviews-edit">
              <textarea
                className="FormControl MpUserReviews-textarea"
                rows={3}
                maxlength={2000}
                placeholder={this.t('edit_placeholder') as unknown as string}
                value={this.editBody}
                oninput={(e: InputEvent) => (this.editBody = (e.target as HTMLTextAreaElement).value)}
              />
              <div className="MpUserReviews-editActions">
                <Button className="Button Button--primary Button--sm" loading={this.saving} onclick={() => this.saveEdit(r)}>
                  {this.t('save')}
                </Button>
                <Button className="Button Button--sm" disabled={this.saving} onclick={() => this.cancelEdit()}>
                  {this.t('cancel')}
                </Button>
              </div>
            </div>
          ) : (
            r.body && <p className="MpUserReviews-text">{r.body}</p>
          )}
        </div>
      </div>
    );
  }
}
