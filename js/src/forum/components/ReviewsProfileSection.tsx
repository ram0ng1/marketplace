import app from 'flarum/forum/app';
import Component from 'flarum/common/Component';
import humanTime from 'flarum/common/helpers/humanTime';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';
import MpSkeleton from './MpSkeleton';

declare const m: any;

type UserReview = {
  id: string;
  type: 'product' | 'seller' | 'received';
  rating: number;
  body: string | null;
  target_name: string | null;
  target_id?: number | null;
  created_at: string | null;
};

/**
 * Aba "Reviews" do perfil: avaliacoes que o usuario ESCREVEU (de produto e de
 * vendedor), separada da pagina de vendedor (que mostra as recebidas). Lista
 * publica das aprovadas, com nota, alvo e data.
 */
export default class ReviewsProfileSection extends Component {
  loading = false;
  data: UserReview[] | null = null;
  fetchedFor = 0;

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.user_reviews.' + k, vars);
  }

  ensureLoaded(userId: number) {
    if (!userId || this.fetchedFor === userId) return;
    this.fetchedFor = userId;
    this.loading = true;
    this.data = null;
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

  stars(rating: number) {
    return (
      <span className="MpUserReviews-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={'fas fa-star' + (n <= rating ? ' is-on' : '')} />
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

    return (
      <div className="MpUserReviews-item" key={r.id}>
        <span className={'MpUserReviews-icon MpUserReviews-icon--' + r.type}>
          <i className={'fas ' + icon} />
        </span>
        <div className="MpUserReviews-body">
          <div className="MpUserReviews-top">
            {this.stars(r.rating)}
            <span className="MpUserReviews-target">{target}</span>
            {r.created_at && <span className="MpUserReviews-date">{humanTime(new Date(r.created_at))}</span>}
          </div>
          {r.body && <p className="MpUserReviews-text">{r.body}</p>}
        </div>
      </div>
    );
  }
}
