import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { MpNavHelper } from './MpNavHelper';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

type DownloadItem = {
  id: number;
  product_id?: number;
  product_name: string;
  product_type: string;
  product_image?: string | null;
  version: string | null;
  order_reference: string;
  purchased_at?: string | null;
  created_at?: string | null;
  download_count: number;
  download_limit: number;
  can_download: boolean;
  is_pool?: boolean;
};

export default class DownloadsPage extends Page {
  items: DownloadItem[] = [];
  loading = true;
  error: string | null = null;
  search = '';
  private _loadStarted = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpDownloads-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.downloads.title')));
    if (!loginGuard()) return;
    // Marca ANTES de carregar: sem isso o gate de `view()` dispara um 2º
    // load idêntico no 1º render (dois requests para a mesma tela). O gate
    // continua servindo ao caso que ele existe para: usuário que loga no
    // modal e precisa carregar a página depois.
    this._loadStarted = true;
    this.load();
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      const r = await apiPreload('downloads', '/marketplace/my/downloads');
      this.items = (r.data ?? []).filter((it: any) => it.product_type === 'digital');
    } catch (e: any) {
      this.items = [];
      this.error = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.downloads.' + k, vars);
  }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    });
  }

  filtered(): DownloadItem[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.items;
    return this.items.filter((it) => it.product_name.toLowerCase().includes(q) || (it.order_reference ?? '').toLowerCase().includes(q));
  }

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filtered();
    return (
      <div className="MpDownloads">
        {MpNavHelper()}
        <header className="MpDownloads-header">
          <div className="MpDownloads-headerTitle">
            <h1>{this.t('title')}</h1>
            <span className="MpDownloads-count">
              {this.items.length} {this.t('items') || 'itens'}
            </span>
          </div>
        </header>

        <section className="MpDownloads-section">
          <div className="MpDownloads-toolbar">
            <div className="MpDownloads-searchWrap">
              <i className="fas fa-search" />
              <input
                type="text"
                placeholder={this.t('search_placeholder') as unknown as string}
                value={this.search}
                oninput={(e: InputEvent) => {
                  this.search = (e.target as HTMLInputElement).value;
                  m.redraw();
                }}
              />
            </div>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary MpDownloads-shopBtn">
              <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
            </a>
          </div>

          {this.loading ? (
            this.renderSkeleton()
          ) : this.error ? (
            this.renderError()
          ) : list.length === 0 ? (
            this.renderEmpty()
          ) : (
            <div className="MpDownloads-grid">{list.map((it) => this.renderCard(it))}</div>
          )}
        </section>
      </div>
    );
  }

  renderCard(it: DownloadItem) {
    const limit = Number(it.download_limit) || 0;
    const used = Number(it.download_count) || 0;
    const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
    const color = this.colorFor(it.product_name);
    const date = it.purchased_at || it.created_at;

    return (
      <div className="MpDownloads-card" key={it.id}>
        <div className="MpDownloads-cardHead">
          <div className="MpDownloads-cardIcon" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}>
            {it.product_image ? <img {...mpImage(it.product_image)} alt="" loading="lazy" /> : <i className="fas fa-file-archive" />}
          </div>
          <div className="MpDownloads-cardMain">
            <h3 className="MpDownloads-cardTitle">{it.product_name}</h3>
            <div className="MpDownloads-cardChips">
              {it.version && (
                <span className="MpChip">
                  <i className="fas fa-code-branch" /> {it.version}
                </span>
              )}
              <span className="MpChip">
                <i className="fas fa-receipt" /> {it.order_reference}
              </span>
            </div>
          </div>
          {it.can_download ? (
            it.is_pool ? (
              // Pool: vai pra TicketPage (com QR code), não download direto
              <a
                className="MpBtn MpBtn--info MpBtn--small"
                href={app.forum.attribute('baseUrl') + '/my/ticket/' + it.id}
                onclick={(e: MouseEvent) => {
                  e.preventDefault();
                  m.route.set('/my/ticket/' + it.id);
                }}
                title={(this.t('view_ticket') as unknown as string) || 'Abrir ingresso'}
              >
                <i className="fas fa-ticket-alt" /> {this.t('view_ticket') || 'Abrir ingresso'}
              </a>
            ) : (
              <a
                className="MpBtn MpBtn--info MpBtn--small"
                href={app.forum.attribute('apiUrl') + '/marketplace/download/' + it.id}
                target="_blank"
                rel="noopener"
                title={this.t('download') as unknown as string}
              >
                <i className="fas fa-download" /> {this.t('download') || 'Baixar'}
              </a>
            )
          ) : (
            <span className="MpBadge MpBadge--disabled">
              <i className="fas fa-ban" /> {this.t('exhausted') || 'Limite atingido'}
            </span>
          )}
        </div>

        <div className="MpDownloads-counter">
          {limit === 0 ? (
            <span className="MpDownloads-counterText">
              <i className="fas fa-infinity" /> {this.t('unlimited') || 'Downloads ilimitados'} · {used} {this.t('downloads') || 'downloads'}
            </span>
          ) : (
            <>
              <span className="MpDownloads-counterText">
                <strong>{used}</strong>/{limit} {this.t('downloads') || 'downloads'}
              </span>
              <div className="MpDownloads-progress">
                <span style={{ width: pct + '%' }} />
              </div>
            </>
          )}
        </div>

        <div className="MpDownloads-cardFoot">
          <span className="MpDownloads-cardFootText">
            <i className="far fa-calendar" /> {this.t('purchased_on', { date: this.formatDate(date) }) || `Comprado em ${this.formatDate(date)}`}
          </span>
        </div>
      </div>
    );
  }

  /** Espelha o .MpDownloads-card real: ícone + título/chips + botão de ação. */
  renderSkeleton() {
    return (
      <div className="MpDownloads-grid MpSkel-mirror" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={String(i)} className="MpDownloads-card">
            <div className="MpDownloads-cardHead">
              <div className="MpSkel MpSkel--cardIcon" />
              <div className="MpDownloads-cardMain">
                <div className="MpSkel MpSkel--line MpSkel--w-70" />
                <div className="MpSkel-chips">
                  <div className="MpSkel MpSkel--chip MpSkel--chip-sm" />
                  <div className="MpSkel MpSkel--chip MpSkel--chip-md" />
                </div>
              </div>
              <div className="MpSkel MpSkel--qty" />
            </div>
            <div className="MpDownloads-counter">
              <div className="MpSkel MpSkel--line MpSkel--tx-md" />
              <div className="MpSkel MpSkel--progress" />
            </div>
            <div className="MpDownloads-cardFoot">
              <div className="MpSkel MpSkel--line MpSkel--tx-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  renderError() {
    return (
      <div className="MpDownloads-empty">
        <i className="fas fa-exclamation-triangle" style={{ color: 'var(--mp-danger)' }} />
        <p>{this.t('load_error', { fallback: 'Falha ao carregar seus downloads.' })}</p>
        <button
          type="button"
          className="MpBtn MpBtn--primary"
          onclick={() => {
            this._loadStarted = false;
            this.load();
          }}
        >
          <i className="fas fa-sync-alt" /> {this.t('retry', { fallback: 'Tentar novamente' })}
        </button>
      </div>
    );
  }

  renderEmpty() {
    return (
      <div className="MpDownloads-empty">
        <i className="fas fa-cloud-download-alt" />
        <p>{this.t('empty')}</p>
        <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
          <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
        </a>
      </div>
    );
  }
}
