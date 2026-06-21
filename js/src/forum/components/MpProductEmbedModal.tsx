import app from 'flarum/forum/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import { formatMoney } from '../../common/utils/currency';
import { safeHref } from '../../common/utils/safeHref';

declare const m: any;

type Meta = {
  found: boolean;
  id?: number;
  name?: string;
  description?: string;
  description_full?: string;
  image_url?: string | null;
  price?: number;
  price_yearly?: number | null;
  billing_cycle?: 'one_time' | 'monthly' | 'yearly';
  dual_billing?: boolean;
  type?: 'physical' | 'digital' | 'service';
  is_pool?: boolean;
  is_composer?: boolean;
  package_name?: string | null;
  is_open_source?: boolean;
  category?: string | null;
  rating?: number;
  reviews_count?: number;
  url?: string;
};

type TypeMeta = { key: string; icon: string; labelKey: string };

function resolveType(meta: Meta): TypeMeta {
  if (meta.is_pool) return { key: 'pool', icon: 'fas fa-ticket-alt', labelKey: 'pool' };
  if (meta.is_composer) return { key: 'composer', icon: 'fab fa-php', labelKey: 'composer' };
  if (meta.type === 'service') return { key: 'service', icon: 'fas fa-concierge-bell', labelKey: 'service' };
  if (meta.type === 'physical') return { key: 'physical', icon: 'fas fa-box', labelKey: 'physical' };
  return { key: 'digital', icon: 'fas fa-cloud-download-alt', labelKey: 'digital' };
}

interface Attrs extends IInternalModalAttrs {
  meta: Meta;
}

/**
 * Modal exibido ao clicar num card de produto incorporado num post.
 * Mostra detalhes completos sem precisar abrir nova aba.
 */
export default class MpProductEmbedModal extends Modal<Attrs> {
  className() {
    const t = resolveType(this.attrs.meta);
    return `Modal--medium MpEmbedModal MpEmbedModal--${t.key}`;
  }

  title() {
    return this.attrs.meta.name || '';
  }

  t(k: string, vars?: any): string {
    return app.translator.trans('ramon-marketplace.forum.embed.modal.' + k, vars) as unknown as string;
  }

  tt(k: string): string {
    return app.translator.trans('ramon-marketplace.forum.embed.' + k) as unknown as string;
  }

  content() {
    const meta = this.attrs.meta;
    const t = resolveType(meta);
    const typeLabel = this.tt('types.' + t.labelKey);
    const desc = meta.description_full || meta.description || '';
    const isFree = meta.is_open_source || (meta.price ?? 0) === 0;

    const hasRating = !!(meta.reviews_count && meta.rating);
    const showDetails = (meta.is_composer && meta.package_name) || !!meta.billing_cycle;

    return (
      <div className="Modal-body MpEmbedModal-body">
        <div className="MpEmbedModal-hero">
          <div className="MpEmbedModal-thumb">{meta.image_url ? <img src={meta.image_url} alt="" loading="lazy" /> : <i className={t.icon} />}</div>

          <div className="MpEmbedModal-heroInfo">
            <div className="MpEmbedModal-meta">
              <span className={`MpEmbedModal-typeChip MpEmbedModal-typeChip--${t.key}`}>
                <i className={t.icon} /> {typeLabel}
              </span>
              {meta.category && <span className="MpEmbedModal-cat">{meta.category}</span>}
              {meta.is_open_source && (
                <span className="MpEmbedModal-tag MpEmbedModal-tag--free">
                  <i className="fas fa-code-branch" /> {this.tt('oss')}
                </span>
              )}
            </div>

            <div className="MpEmbedModal-priceRow">
              {isFree ? (
                <span className="MpEmbedModal-priceFree">{this.tt('free')}</span>
              ) : meta.dual_billing && meta.price_yearly ? (
                <span className="MpEmbedModal-price">
                  <strong>{formatMoney(meta.price ?? 0)}</strong>
                  <small>{this.tt('per_month')}</small>
                  <span className="MpEmbedModal-sep">·</span>
                  <strong>{formatMoney(meta.price_yearly)}</strong>
                  <small>{this.tt('per_year')}</small>
                </span>
              ) : (
                <span className="MpEmbedModal-price">
                  <strong>{formatMoney(meta.price ?? 0)}</strong>
                  {meta.billing_cycle === 'monthly' && <small>{this.tt('per_month')}</small>}
                  {meta.billing_cycle === 'yearly' && <small>{this.tt('per_year')}</small>}
                </span>
              )}

              {hasRating ? (
                <span className="MpEmbedModal-rating">
                  <i className="fas fa-star" /> <span>{meta.rating!.toFixed(1)}</span>
                  <small>{this.t('reviews_count', { count: meta.reviews_count })}</small>
                </span>
              ) : (
                <span className="MpEmbedModal-rating MpEmbedModal-rating--empty">
                  <i className="far fa-star" /> {this.t('no_reviews')}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="MpEmbedModal-section">
          <h4 className="MpEmbedModal-sectionTitle">{this.t('description')}</h4>
          {desc ? (
            <p className="MpEmbedModal-desc">{desc}</p>
          ) : (
            <p className="MpEmbedModal-desc MpEmbedModal-desc--empty">{this.t('no_description')}</p>
          )}
        </div>

        {showDetails && (
          <div className="MpEmbedModal-section">
            <h4 className="MpEmbedModal-sectionTitle">{this.t('details')}</h4>
            <dl className="MpEmbedModal-details">
              {meta.is_composer && meta.package_name && (
                <div className="MpEmbedModal-detailRow">
                  <dt>{this.t('package')}</dt>
                  <dd>
                    <code>{meta.package_name}</code>
                  </dd>
                </div>
              )}
              {meta.billing_cycle && (
                <div className="MpEmbedModal-detailRow">
                  <dt>{this.t('billing')}</dt>
                  <dd>{this.billingLabel()}</dd>
                </div>
              )}
            </dl>
          </div>
        )}

        <div className="MpEmbedModal-actions">
          <button type="button" className="MpBtn MpBtn--ghost MpEmbedModal-close" onclick={() => app.modal.close()}>
            {this.t('close')}
          </button>
          <a href={safeHref(meta.url)} className="MpBtn MpBtn--primary MpEmbedModal-open" target="_blank" rel="noopener noreferrer">
            {this.t('open')} <i className="fas fa-arrow-right" />
          </a>
        </div>
      </div>
    );
  }

  billingLabel(): string {
    const meta = this.attrs.meta;
    if (meta.dual_billing) return this.t('billing_dual');
    if (meta.billing_cycle === 'monthly') return this.t('billing_monthly');
    if (meta.billing_cycle === 'yearly') return this.t('billing_yearly');
    return this.t('billing_one_time');
  }
}
