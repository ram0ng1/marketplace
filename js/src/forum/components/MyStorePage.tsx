import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LinkButton from 'flarum/common/components/LinkButton';
import MpSkeleton from './MpSkeleton';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import SellerAnalytics from './SellerAnalytics';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type Store = {
  id: number;
  store_name: string;
  store_slug: string;
  bio: string | null;
  logo: string | null;
  status: 'pending' | 'active' | 'suspended';
  connected: boolean;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  commission_rate: number | null;
  rating_avg: number;
  rating_count: number;
};

type Meta = { enabled: boolean; can_sell: boolean };

/**
 * "Minha Loja": ponto de entrada do vendedor. Mostra o formulário de abertura
 * (quando o membro tem a permissão marketplace.sell e ainda não abriu loja),
 * ou o painel da loja existente — status de aprovação + edição dos dados. O
 * formulário só envia store_name/bio/logo: status e comissão são decisão do
 * admin (a defesa server-side vive em SaveMyStoreController).
 */
export default class MyStorePage extends Page {
  loading = true;
  errored = false;
  store: Store | null = null;
  meta: Meta = { enabled: false, can_sell: false };
  saving = false;
  connecting = false;
  refreshing = false;
  uploadingLogo = false;
  form = { store_name: '', bio: '' };

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    if (!loginGuard()) return;
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.store.' + k, vars);
  }

  async load() {
    this.loading = true;
    this.errored = false;
    m.redraw();
    try {
      const r = await apiPreload('store', '/marketplace/my/store');
      this.store = r.data ?? null;
      this.meta = r.meta ?? { enabled: false, can_sell: false };
      if (this.store) {
        this.form = {
          store_name: this.store.store_name ?? '',
          bio: this.store.bio ?? '',
        };
      }
    } catch (e) {
      this.errored = true;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /** URL do logo: filename do upload vira /assets/marketplace/...; URL/data fica como está. */
  logoUrl(logo: string | null): string | null {
    if (!logo) return null;
    return /^(https?:|data:|\/)/.test(logo) ? logo : '/assets/marketplace/' + logo;
  }

  async uploadLogo(file: File | null | undefined) {
    if (!file || this.uploadingLogo) return;
    if (file.size > 3 * 1024 * 1024) {
      app.alerts.show({ type: 'error' }, this.t('logo_too_large'));
      return;
    }
    this.uploadingLogo = true;
    m.redraw();
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(app.forum.attribute('apiUrl') + '/marketplace/my/store/logo', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': app.session.csrfToken },
        body: fd,
      });
      if (!res.ok) throw new Error('upload_failed');
      const json = await res.json();
      if (this.store) this.store.logo = json?.data?.logo ?? this.store.logo;
      app.alerts.show({ type: 'success' }, this.t('logo_saved'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('logo_failed'));
    } finally {
      this.uploadingLogo = false;
      m.redraw();
    }
  }

  async save(creating: boolean) {
    const name = this.form.store_name.trim();
    if (!name) {
      app.alerts.show({ type: 'error' }, this.t('store_name_required'));
      return;
    }
    this.saving = true;
    m.redraw();
    try {
      await api(creating ? 'POST' : 'PATCH', '/marketplace/my/store', {
        store_name: name,
        bio: this.form.bio,
      });
      app.alerts.show({ type: 'success' }, this.t('saved'));
      await this.load();
    } catch (e: any) {
      const code = e?.response?.error || 'save_failed';
      app.alerts.show({ type: 'error' }, this.t(code, { fallback: this.t('save_failed') }));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));

    return (
      <div className="MpAccount MpStore">
        {MpNavHelper()}
        <header className="MpAccount-header">
          <div className="MpAccount-headerTitle">
            <h1>{this.t('title')}</h1>
          </div>
        </header>
        <section className="MpAccount-section">{this.renderBody()}</section>
      </div>
    );
  }

  renderBody() {
    if (this.loading) return <MpSkeleton variant="store" />;

    if (this.errored) {
      return (
        <div className="MpStore-notice MpStore-notice--error">
          <i className="fas fa-exclamation-triangle" /> <span>{this.t('load_failed')}</span>{' '}
          <Button className="Button Button--text" onclick={() => this.load()}>
            {this.t('retry')}
          </Button>
        </div>
      );
    }

    if (!this.meta.enabled) {
      return this.notice('info', 'fas fa-store-slash', this.t('disabled_title'), this.t('disabled_desc'));
    }

    if (this.store) return this.renderStore(this.store);

    if (!this.meta.can_sell) {
      return this.notice('info', 'fas fa-lock', this.t('no_permission_title'), this.t('no_permission_desc'));
    }

    return this.renderForm(true);
  }

  notice(kind: string, icon: string, title: any, desc: any) {
    return (
      <div className={'MpStore-notice MpStore-notice--' + kind}>
        <i className={icon} />
        <div>
          <strong>{title}</strong>
          <p>{desc}</p>
        </div>
      </div>
    );
  }

  statusBadge(status: string) {
    return <span className={'MarketplaceBadge MarketplaceBadge--' + status}>{this.t('status_' + status)}</span>;
  }

  renderStore(s: Store) {
    return (
      <>
        <div className="MpStore-statusCard">
          <div className="MpStore-statusRow">
            <span className="MpStore-statusLabel">{this.t('status_label')}</span>
            {this.statusBadge(s.status)}
          </div>
          {s.status === 'pending' && <p className="MpStore-hint">{this.t('status_pending_hint')}</p>}
          {s.status === 'suspended' && <p className="MpStore-hint">{this.t('status_suspended_hint')}</p>}
        </div>

        {this.renderPayoutCard(s)}

        <SellerAnalytics />

        <div className="MpStore-sellerLinks">
          <LinkButton className="Button MpStore-productsLink" href={app.route('marketplace.my_products')} icon="fas fa-box">
            {this.t('manage_products')}
          </LinkButton>
          <LinkButton className="Button" href={app.route('marketplace.my_coupons')} icon="fas fa-tags">
            {app.translator.trans('ramon-marketplace.forum.seller_coupons.manage')}
          </LinkButton>
          <LinkButton className="Button" href={app.route('marketplace.messages')} icon="fas fa-comments">
            {app.translator.trans('ramon-marketplace.forum.messages.title')}
          </LinkButton>
        </div>

        {this.renderForm(false)}
      </>
    );
  }

  renderPayoutCard(s: Store) {
    return (
      <div className="MpStore-payoutCard">
        <h3>{this.t('stripe_title')}</h3>
        {s.connected ? (
          <>
            <p className={'MpStore-connStatus ' + (s.payouts_enabled ? 'is-ok' : 'is-pending')}>
              <i className={'fas ' + (s.payouts_enabled ? 'fa-check-circle' : 'fa-clock')} />{' '}
              {s.payouts_enabled ? this.t('stripe_payouts_ready') : this.t('stripe_payouts_pending')}
            </p>
            <div className="MpStore-payoutActions">
              {!s.payouts_enabled && (
                <a className="Button Button--primary" href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer">
                  <i className="fab fa-stripe-s" /> {this.t('stripe_finish_onboarding')}
                </a>
              )}
              {!s.payouts_enabled && (
                <Button className="Button" icon="fas fa-sync-alt" loading={this.refreshing} onclick={() => this.refreshStripe()}>
                  {this.t('stripe_refresh')}
                </Button>
              )}
              <Button className="Button Button--text" icon="fas fa-unlink" onclick={() => this.disconnectStripe()}>
                {this.t('stripe_disconnect')}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="MpStore-hint">{this.t('stripe_desc')}</p>
            <Button className="Button Button--primary" icon="fab fa-stripe-s" loading={this.connecting} onclick={() => this.connectStripe()}>
              {this.t('stripe_connect')}
            </Button>
          </>
        )}
      </div>
    );
  }

  async connectStripe() {
    this.connecting = true;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/connect/authorize');
      if (r?.data?.url) {
        window.location.href = r.data.url;
        return;
      }
    } catch (e: any) {
      const code = e?.response?.error || 'stripe_connect_failed';
      const key = code === 'not_configured' ? 'stripe_not_configured' : 'stripe_connect_failed';
      app.alerts.show({ type: 'error' }, this.t(key));
    }
    this.connecting = false;
    m.redraw();
  }

  async disconnectStripe() {
    if (!confirm(extractText(this.t('stripe_disconnect_confirm')))) return;
    try {
      await api('POST', '/marketplace/connect/disconnect');
      await this.load();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('save_failed'));
    }
  }

  async refreshStripe() {
    this.refreshing = true;
    m.redraw();
    try {
      await api('POST', '/marketplace/connect/refresh');
      await this.load();
      app.alerts.show({ type: 'success' }, this.t('stripe_refreshed'));
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('stripe_connect_failed'));
    } finally {
      this.refreshing = false;
      m.redraw();
    }
  }

  renderForm(creating: boolean) {
    return (
      <div className="MpStore-form">
        <h3>{creating ? this.t('open_title') : this.t('edit_title')}</h3>
        {creating && <p className="MpStore-hint">{this.t('open_desc')}</p>}

        {!creating && (
          <div className="MpStore-field">
            {this.t('field_logo')}
            <div className="MpStore-logoRow">
              <span className="MpStore-logoPreview">
                {this.store?.logo ? <img src={this.logoUrl(this.store.logo) as string} alt="" /> : <i className="fas fa-store" />}
              </span>
              <label className={'MpStore-logoUpload' + (this.uploadingLogo ? ' is-uploading' : '')}>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
                  style={{ display: 'none' }}
                  onchange={(e: Event) => this.uploadLogo((e.target as HTMLInputElement).files?.[0])}
                />
                <i className={this.uploadingLogo ? 'fas fa-circle-notch fa-spin' : 'fas fa-upload'} />
                <span>{this.t('logo_choose')}</span>
              </label>
            </div>
            <small className="MpStore-hint">{this.t('logo_hint')}</small>
          </div>
        )}

        <label className="MpStore-field">
          {this.t('field_store_name')}
          <input
            className="FormControl"
            maxlength={120}
            value={this.form.store_name}
            oninput={(e: InputEvent) => (this.form.store_name = (e.target as HTMLInputElement).value)}
          />
        </label>

        <label className="MpStore-field">
          {this.t('field_bio')}
          <textarea
            className="FormControl"
            rows={3}
            maxlength={2000}
            value={this.form.bio}
            oninput={(e: InputEvent) => (this.form.bio = (e.target as HTMLTextAreaElement).value)}
          />
        </label>

        <Button className="Button Button--primary" icon="fas fa-save" loading={this.saving} onclick={() => this.save(creating)}>
          {creating ? this.t('create') : this.t('save')}
        </Button>
      </div>
    );
  }
}
