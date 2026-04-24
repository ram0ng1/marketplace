import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';

const REDIRECT_SECONDS = 5;

export default class CheckoutSuccessPage extends Page {
  order: any = null;
  loading = true;
  polls = 0;
  redirectTimer: any = null;
  countdown = REDIRECT_SECONDS;
  redirectCancelled = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplaceSuccessPage';
    this.poll();
  }

  onremove(vnode: any) {
    super.onremove(vnode);
    this.stopCountdown();
  }

  async poll() {
    const id = m.route.param('id');
    try {
      const r = await api('GET', `/marketplace/checkout/${id}`);
      this.order = r.data;
    } catch {
      /* ignore */
    } finally {
      this.loading = false;
      m.redraw();
    }
    if (this.order && this.order.payment_status === 'pending' && this.polls < 10) {
      this.polls++;
      setTimeout(() => this.poll(), 2500);
      return;
    }
    this.maybeStartCountdown();
  }

  /**
   * Decide para onde redirecionar após a compra:
   *  - Se comprou pacote Composer (package_name) OU assinatura → /my/packages
   *  - Se comprou digital sem package_name                     → /my/downloads
   *  - Caso contrário (físico puro)                            → sem redirect
   */
  getRedirectTarget(): string | null {
    const paid = this.order?.payment_status === 'paid';
    if (!paid) return null;

    const items = this.order?.items ?? [];
    const hasPackage = items.some((it: any) => it.package_name);
    const hasSubscription = items.some((it: any) =>
      it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly'
    );
    const hasDigital = items.some((it: any) => it.product_type === 'digital');

    if (hasPackage || hasSubscription) return app.route('marketplace.packages');
    if (hasDigital) return app.route('marketplace.downloads');
    return null;
  }

  maybeStartCountdown() {
    if (this.redirectTimer || this.redirectCancelled) return;
    const target = this.getRedirectTarget();
    if (!target) return;

    this.countdown = REDIRECT_SECONDS;
    this.redirectTimer = setInterval(() => {
      this.countdown--;
      m.redraw();
      if (this.countdown <= 0) {
        this.stopCountdown();
        m.route.set(target);
      }
    }, 1000);
  }

  stopCountdown() {
    if (this.redirectTimer) {
      clearInterval(this.redirectTimer);
      this.redirectTimer = null;
    }
  }

  cancelRedirect() {
    this.redirectCancelled = true;
    this.stopCountdown();
  }

  t(k: string, vars?: any) { return app.translator.trans('ramon-marketplace.forum.' + k, vars); }

  view() {
    const paid = this.order?.payment_status === 'paid';
    const items = this.order?.items ?? [];
    const hasDigital = items.some((it: any) => it.product_type === 'digital');
    const hasPackage = items.some((it: any) => it.package_name);
    const hasSubscription = items.some((it: any) =>
      it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly'
    );
    const gotoPackages = hasPackage || hasSubscription;
    const redirecting = this.getRedirectTarget() && this.redirectTimer && !this.redirectCancelled;

    return (
      <div className="container MarketplaceSuccess">
        {this.loading ? (
          <LoadingIndicator />
        ) : !this.order ? (
          <p>{this.t('success.not_found')}</p>
        ) : (
          <div className="MarketplaceSuccess-card">
            <div className="MarketplaceSuccess-iconWrap">
              <i className={`fas ${paid ? 'fa-check' : 'fa-hourglass-half'} MarketplaceSuccess-icon`} />
            </div>
            <h1>{paid ? this.t('success.paid_title') : this.t('success.pending_title')}</h1>
            <div className="MarketplaceSuccess-ref">
              {this.t('success.reference')}: <strong>{this.order.reference}</strong>
            </div>
            <div className="MarketplaceSuccess-total">
              {this.t('cart.total')}: <strong>{formatMoney(this.order.total)}</strong>
            </div>

            {redirecting && (
              <div className="MarketplaceSuccess-redirect">
                <i className={`fas ${gotoPackages ? 'fa-box-open' : 'fa-download'}`} />
                <span>
                  {this.t(gotoPackages ? 'success.redirecting_packages' : 'success.redirecting', { count: this.countdown })}
                </span>
                <button type="button" className="Button Button--text" onclick={() => this.cancelRedirect()}>
                  {this.t('success.cancel_redirect')}
                </button>
              </div>
            )}

            <div className="MarketplaceSuccess-actions">
              {paid && gotoPackages && (
                <a
                  href={app.route('marketplace.packages')}
                  config={m.route.link}
                  className="Button Button--primary"
                  onclick={() => this.stopCountdown()}
                >
                  <i className="fab fa-php" /> {this.t('success.go_packages')}
                </a>
              )}
              {paid && !gotoPackages && hasDigital && (
                <a
                  href={app.route('marketplace.downloads')}
                  config={m.route.link}
                  className="Button Button--primary"
                  onclick={() => this.stopCountdown()}
                >
                  <i className="fas fa-download" /> {this.t('success.go_downloads')}
                </a>
              )}
              <a
                href={app.route('marketplace.orders')}
                config={m.route.link}
                className={`Button ${paid && (gotoPackages || hasDigital) ? '' : 'Button--primary'}`}
                onclick={() => this.cancelRedirect()}
              >
                <i className="fas fa-list-ul" /> {this.t('success.view_orders')}
              </a>
              <a
                href={app.route('marketplace.shop')}
                config={m.route.link}
                className="Button"
                onclick={() => this.cancelRedirect()}
              >
                {this.t('success.continue')}
              </a>
            </div>

            {!paid && (
              <div className="MarketplaceSuccess-pending">
                <i className="fas fa-spinner" /> {this.t('success.waiting_payment')}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
}
