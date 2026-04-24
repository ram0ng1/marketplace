import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';

declare const m: any;

type DownloadItem = {
  id: number;
  product_name: string;
  product_type: string;
  version: string | null;
  order_reference: string;
  created_at: string;
  download_count: number;
  download_limit: number;
  can_download: boolean;
};

export default class DownloadsPage extends Page {
  items: DownloadItem[] = [];
  loading = true;
  search = '';

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MpDownloads-body';
    if (!app.session.user) { m.route.set('/'); return; }
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/my/downloads');
      this.items = (r.data ?? []).filter((it: any) => it.product_type === 'digital');
    } catch {
      this.items = [];
    }
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) { return app.translator.trans('ramon-marketplace.forum.downloads.' + k, vars); }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  }

  filtered(): DownloadItem[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.items;
    return this.items.filter((it) =>
      it.product_name.toLowerCase().includes(q)
      || it.order_reference.toLowerCase().includes(q)
    );
  }

  view() {
    const list = this.filtered();
    return (
      <div className="MpDownloads">
        <header className="MpDownloads-header">
          <h1>{this.t('title')}</h1>
          <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--dark">
            <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
          </a>
        </header>

        <section className="MpDownloads-section">
          <div className="MpDownloads-sectionHead">
            <h2>{this.t('section_title') || 'Meus arquivos'}</h2>
            <span className="MpDownloads-count">{this.items.length} {this.t('items') || 'itens'}</span>
          </div>

          <div className="MpDownloads-searchWrap">
            <i className="fas fa-search" />
            <input
              type="text"
              placeholder={this.t('search_placeholder') as string}
              value={this.search}
              oninput={(e: InputEvent) => { this.search = (e.target as HTMLInputElement).value; m.redraw(); }}
            />
          </div>

          {this.loading ? (
            this.renderSkeleton()
          ) : list.length === 0 ? (
            this.renderEmpty()
          ) : (
            <div className="MpDownloads-grid">
              {list.map((it) => this.renderCard(it))}
            </div>
          )}
        </section>
      </div>
    );
  }

  renderCard(it: DownloadItem) {
    const limit = Number(it.download_limit) || 0;
    const used  = Number(it.download_count) || 0;
    const pct   = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
    const color = this.colorFor(it.product_name);

    return (
      <div className="MpDownloads-card" key={it.id}>
        <div className="MpDownloads-cardHead">
          <div
            className="MpDownloads-cardIcon"
            style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}
          >
            <i className="fas fa-file-archive" />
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
            <a
              className="MpBtn MpBtn--primary MpBtn--small"
              href={app.forum.attribute('apiUrl') + '/marketplace/download/' + it.id}
              target="_blank"
              rel="noopener"
              title={this.t('download') as string}
            >
              <i className="fas fa-download" /> {this.t('download') || 'Baixar'}
            </a>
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
            {this.t('purchased_on', { date: this.formatDate(it.created_at) }) || `Comprado em ${this.formatDate(it.created_at)}`}
          </span>
        </div>
      </div>
    );
  }

  renderSkeleton() {
    return (
      <div className="MpDownloads-grid">
        {[0, 1, 2].map((i) => (
          <div key={String(i)} className="MpDownloads-cardSkel">
            <div className="MpDownloads-skelAvatar shimmer" />
            <div className="MpDownloads-skelBody">
              <div className="MpDownloads-skelLine MpDownloads-skelLine--lg shimmer" />
              <div className="MpDownloads-skelLine MpDownloads-skelLine--sm shimmer" />
              <div className="MpDownloads-skelLine MpDownloads-skelLine--md shimmer" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  renderEmpty() {
    return (
      <div className="MpDownloads-empty">
        <i className="fas fa-cloud-download-alt" />
        <p>{this.t('empty')}</p>
        <a
          href={app.route('marketplace.shop')}
          config={m.route.link}
          className="MpBtn MpBtn--primary"
        >
          <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
        </a>
      </div>
    );
  }

  // Cor derivada deterministicamente do nome do produto
  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }
}
