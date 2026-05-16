import app from 'flarum/forum/app';
import { formatMoney } from '../../common/utils/currency';
import MpProductEmbedModal from './MpProductEmbedModal';

declare const m: any;

/**
 * Sanitiza href/src antes de render. Hoje o backend (OembedController)
 * só retorna same-origin URLs, mas defense-in-depth: scheme allowlist
 * estrito + same-origin check. Sem isso, se o backend mudar pra aceitar
 * upstream marketplaces, javascript:/data: URLs viram XSS via click.
 */
function safeHref(url: string | null | undefined): string {
  if (!url) return '#';
  try {
    const u = new URL(url, location.origin);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '#';
    return u.href;
  } catch {
    return '#';
  }
}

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

function tt(k: string): string {
  return app.translator.trans('ramon-marketplace.forum.embed.' + k) as unknown as string;
}

/**
 * Card embed renderizado no lugar de um link de produto colado num post.
 * Recebe os metadados pré-buscados (cache feito pelo embedScanner).
 *
 * Click abre o modal de detalhes (em vez de nova aba). Ctrl/middle-click
 * preservam o comportamento padrão (abrir nova aba).
 */
export default class MpProductEmbed {
  attrs!: { meta: Meta };

  oninit(vnode: any) {
    this.attrs = vnode.attrs;
  }

  view() {
    const meta = this.attrs.meta;
    if (!meta.found) return null;

    const isRecurring = meta.billing_cycle && meta.billing_cycle !== 'one_time';
    const cycleLabel = meta.billing_cycle === 'yearly' ? tt('per_year') : tt('per_month');
    const t = resolveType(meta);
    const typeLabel = tt('types.' + t.labelKey);
    const isFree = meta.is_open_source || (meta.price ?? 0) === 0;

    return (
      <a
        href={safeHref(meta.url)}
        className={`MpEmbed MpEmbed--${t.key}`}
        target="_blank"
        rel="noopener"
        title={meta.name}
        onclick={(e: MouseEvent) => {
          // Ctrl/Cmd/middle-click → comportamento padrão (nova aba)
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
          e.preventDefault();
          app.modal.show(MpProductEmbedModal as any, { meta });
        }}
      >
        <div className="MpEmbed-thumb">
          {meta.image_url ? <img src={safeHref(meta.image_url)} alt="" loading="lazy" /> : <i className={t.icon} />}
          <span className="MpEmbed-typeBadge" title={typeLabel}>
            <i className={t.icon} />
          </span>
        </div>

        <div className="MpEmbed-body">
          <div className="MpEmbed-meta">
            <span className="MpEmbed-type">{typeLabel}</span>
            {meta.category && (
              <>
                <span className="MpEmbed-dot">·</span>
                <span className="MpEmbed-cat">{meta.category}</span>
              </>
            )}
            {meta.is_open_source && (
              <span className="MpEmbed-tag MpEmbed-tag--free">
                <i className="fas fa-code-branch" /> {tt('oss')}
              </span>
            )}
          </div>

          <div className="MpEmbed-name">{meta.name}</div>

          {meta.description && <p className="MpEmbed-desc">{meta.description}</p>}

          <div className="MpEmbed-foot">
            <span className="MpEmbed-price">
              {isFree ? (
                <span className="MpEmbed-free">{tt('free')}</span>
              ) : meta.dual_billing && meta.price_yearly ? (
                <>
                  <strong>{formatMoney(meta.price ?? 0)}</strong>
                  <small>{tt('per_month')}</small>
                  <span className="MpEmbed-dot">·</span>
                  <strong>{formatMoney(meta.price_yearly)}</strong>
                  <small>{tt('per_year')}</small>
                </>
              ) : (
                <>
                  <strong>{formatMoney(meta.price ?? 0)}</strong>
                  {isRecurring && <small>{cycleLabel}</small>}
                </>
              )}
            </span>

            {!!(meta.reviews_count && meta.rating) && (
              <span className="MpEmbed-rating" title={`${meta.rating}/5 (${meta.reviews_count})`}>
                <i className="fas fa-star" /> {meta.rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </a>
    );
  }
}
