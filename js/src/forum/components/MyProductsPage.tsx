import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import MpSkeleton from './MpSkeleton';
import LinkButton from 'flarum/common/components/LinkButton';
import extractText from 'flarum/common/utils/extractText';
import humanTime from 'flarum/common/helpers/humanTime';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';
import SellerProductModal, { SellerProduct } from './SellerProductModal';

declare const m: any;

type MyProduct = SellerProduct;

/**
 * "Meus produtos": o vendedor cria/edita/remove os próprios produtos digitais
 * num modal rico (mesma linguagem do form do admin) e envia o arquivo. Só
 * aparecem na vitrine quando a loja está aprovada.
 */
export default class MyProductsPage extends Page {
  loading = true;
  hasStore = false;
  storeActive = false;
  products: MyProduct[] = [];
  uploadingId: number | null = null;
  uploadProgress = 0;
  bumpingId: number | null = null;
  bumpEnabled = true;
  bumpCooldownHours = 24;
  bumpIsPremium = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    if (!loginGuard()) return;
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.my_products.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await apiPreload('my_products', '/marketplace/my/products');
      this.products = r.data ?? [];
      this.hasStore = !!r.meta?.has_store;
      this.storeActive = !!r.meta?.store_active;
      this.bumpEnabled = r.meta?.bump_enabled !== false;
      this.bumpCooldownHours = Number(r.meta?.bump_cooldown_hours ?? 24);
      this.bumpIsPremium = !!r.meta?.bump_is_premium;
    } catch (e) {
      this.products = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  openModal(product: MyProduct | null) {
    app.modal.show(SellerProductModal, { product, onSaved: () => this.load() });
  }

  async remove(p: MyProduct) {
    if (!confirm(extractText(this.t('confirm_delete')))) return;
    try {
      await api('DELETE', `/marketplace/my/products/${p.id}`);
      await this.load();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('delete_failed'));
    }
  }

  async bump(p: MyProduct) {
    if (this.bumpingId) return;
    this.bumpingId = p.id;
    m.redraw();
    try {
      await api('POST', `/marketplace/my/products/${p.id}/bump`);
      app.alerts.show({ type: 'success' }, this.t('bump_done'));
      await this.load();
    } catch (e: any) {
      const code = e?.response?.error;
      app.alerts.show({ type: 'error' }, this.t(code === 'cooldown' ? 'bump_wait' : 'bump_failed'));
    } finally {
      this.bumpingId = null;
      m.redraw();
    }
  }

  pickFile(p: MyProduct, e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploadingId = p.id;
    this.uploadProgress = 0;
    const fd = new FormData();
    fd.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', app.forum.attribute('apiUrl') + `/marketplace/my/products/${p.id}/file`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-CSRF-Token', app.session.csrfToken);
    xhr.upload.onprogress = (ev: ProgressEvent) => {
      if (ev.lengthComputable) {
        this.uploadProgress = Math.round((ev.loaded / ev.total) * 100);
        m.redraw();
      }
    };
    xhr.onload = () => {
      this.uploadingId = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        app.alerts.show({ type: 'success' }, this.t('file_uploaded'));
        this.load();
      } else {
        app.alerts.show({ type: 'error' }, this.t('file_upload_failed'));
        m.redraw();
      }
    };
    xhr.onerror = () => {
      this.uploadingId = null;
      app.alerts.show({ type: 'error' }, this.t('file_upload_failed'));
      m.redraw();
    };
    xhr.send(fd);
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));

    return (
      <div className="MpAccount MpMyProducts">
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
    if (this.loading) return <MpSkeleton variant="list" />;

    if (!this.hasStore) {
      return (
        <div className="MpStore-notice MpStore-notice--info">
          <i className="fas fa-store-slash" />
          <div>
            <strong>{this.t('no_store_title')}</strong>
            <p>{this.t('no_store_desc')}</p>
            <LinkButton className="Button Button--primary" href={app.route('marketplace.store')} icon="fas fa-store">
              {this.t('go_store')}
            </LinkButton>
          </div>
        </div>
      );
    }

    return (
      <>
        {!this.storeActive && (
          <p className="MpStore-notice MpStore-notice--info">
            <i className="fas fa-clock" /> <span>{this.t('store_pending_hint')}</span>
          </p>
        )}

        <Button className="Button Button--primary" icon="fas fa-plus" onclick={() => this.openModal(null)}>
          {this.t('new_product')}
        </Button>

        {this.bumpEnabled && (
          <p className="MpMyProducts-bumpHint">
            <i className="fas fa-arrow-up" />{' '}
            <span>
              {this.t('bump_hint', { hours: this.bumpCooldownHours })}
              {this.bumpIsPremium && <span className="MpMyProducts-bumpPremium"> {this.t('bump_premium_on')}</span>}
            </span>
          </p>
        )}

        {this.products.length === 0 ? (
          <p className="MarketplaceAdmin-empty">{this.t('empty')}</p>
        ) : (
          <div className="MpMyProducts-list">{this.products.map((p) => this.renderRow(p))}</div>
        )}
      </>
    );
  }

  renderRow(p: MyProduct) {
    return (
      <div className="MpMyProducts-row" key={p.id}>
        <div className="MpMyProducts-rowMain">
          <strong>{p.name}</strong>
          <span className="MpMyProducts-price">{p.price > 0 ? formatMoney(p.price) : this.t('free')}</span>
          {!p.active && <span className="MarketplaceBadge MarketplaceBadge--disabled">{this.t('inactive')}</span>}
          {p.has_file ? (
            <span className="MpMyProducts-file">
              <i className="fas fa-check-circle" /> {p.original_filename}
            </span>
          ) : (
            <span className="MpMyProducts-file MpMyProducts-file--missing">
              <i className="fas fa-exclamation-triangle" /> {this.t('no_file')}
            </span>
          )}
        </div>
        <div className="MpMyProducts-rowActions">
          {this.bumpEnabled && this.renderBumpButton(p)}
          <label className="Button Button--small">
            {this.uploadingId === p.id ? this.uploadProgress + '%' : this.t('upload_file')}
            <input type="file" style={{ display: 'none' }} onchange={(e: Event) => this.pickFile(p, e)} />
          </label>
          <Button className="Button Button--small Button--icon" icon="fas fa-edit" onclick={() => this.openModal(p)} />
          <Button className="Button Button--small Button--icon" icon="fas fa-trash" onclick={() => this.remove(p)} />
        </div>
      </div>
    );
  }

  renderBumpButton(p: MyProduct) {
    const canBump = p.can_bump !== false && !p.next_bump_at;
    if (canBump) {
      return (
        <Button
          className="Button Button--small MpMyProducts-bump"
          icon="fas fa-arrow-up"
          loading={this.bumpingId === p.id}
          onclick={() => this.bump(p)}
        >
          {this.t('bump')}
        </Button>
      );
    }
    return (
      <span className="Button Button--small MpMyProducts-bump is-waiting" title={extractText(this.t('bump_wait'))}>
        <i className="fas fa-clock" /> {p.next_bump_at ? humanTime(new Date(p.next_bump_at)) : ''}
      </span>
    );
  }
}
