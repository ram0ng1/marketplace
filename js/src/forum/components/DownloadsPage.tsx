import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';

export default class DownloadsPage extends Page {
  items: any[] = [];
  loading = true;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplaceDownloadsPage';
    if (!app.session.user) {
      m.route.set('/');
      return;
    }
    api('GET', '/marketplace/my/downloads').then((r) => {
      this.items = r.data ?? [];
      this.loading = false;
      m.redraw();
    });
  }

  t(k: string) { return app.translator.trans('ramon-marketplace.forum.' + k); }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  }

  view() {
    const digitalItems = this.items.filter((it) => it.product_type === 'digital');
    return (
      <div className="container MarketplaceDownloads">
        <header className="MarketplaceDownloads-header">
          <h1>{this.t('downloads.title')}</h1>
          <p>{this.t('downloads.subtitle') || 'Seus produtos digitais comprados'}</p>
        </header>

        {this.loading ? (
          <LoadingIndicator />
        ) : this.items.length === 0 ? (
          <div className="MarketplaceDownloads-empty">
            <i className="fas fa-cloud-download-alt" />
            <p>{this.t('downloads.empty')}</p>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="Button Button--primary" style={{ marginTop: 16 }}>
              <i className="fas fa-store" /> {this.t('cart.go_shop')}
            </a>
          </div>
        ) : (
          <ul className="MarketplaceDownloads-list">
            {this.items.map((it) => (
              <li className="MarketplaceDownloads-item" key={it.id}>
                <div className="MarketplaceDownloads-main">
                  <div className="MarketplaceDownloads-icon">
                    <i className={`fas ${it.product_type === 'digital' ? 'fa-file-archive' : 'fa-box'}`} />
                  </div>
                  <div className="MarketplaceDownloads-info">
                    <div className="name">
                      {it.product_name}
                      {it.version && <span className="MarketplaceDownloads-version"><i className="fas fa-code-branch" /> {it.version}</span>}
                    </div>
                    <div className="meta">
                      <span><i className="fas fa-receipt" /> {it.order_reference}</span>
                      {it.created_at && (
                        <span title={new Date(it.created_at).toLocaleString()}>
                          <i className="fas fa-calendar-alt" /> {this.formatDate(it.created_at)}
                        </span>
                      )}
                    </div>
                    {it.product_type === 'digital' && this.renderCounter(it)}
                  </div>
                  {it.product_type === 'digital' && (
                    <div className="MarketplaceDownloads-action">
                      {it.can_download ? (
                        <a
                          className="Button Button--primary"
                          href={app.forum.attribute('apiUrl') + '/marketplace/download/' + it.id}
                          target="_blank"
                          rel="noopener"
                        >
                          <i className="fas fa-download" /> {this.t('downloads.download')}
                        </a>
                      ) : (
                        <span className="MarketplaceBadge MarketplaceBadge--disabled">
                          <i className="fas fa-ban" /> {this.t('downloads.exhausted')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  renderCounter(it: any) {
    const limit = Number(it.download_limit) || 0;
    const used = Number(it.download_count) || 0;
    if (limit === 0) {
      return (
        <div className="counter">
          <i className="fas fa-infinity" /> {this.t('downloads.unlimited') || 'Downloads ilimitados'} ({used} {this.t('downloads.downloads')})
        </div>
      );
    }
    const pct = Math.min(100, (used / limit) * 100);
    return (
      <div className="counter">
        <span>{used}/{limit} {this.t('downloads.downloads')}</span>
        <div className="bar">
          <span style={{ width: pct + '%' }} />
        </div>
      </div>
    );
  }
}
