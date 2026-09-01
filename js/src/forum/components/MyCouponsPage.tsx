import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LinkButton from 'flarum/common/components/LinkButton';
import MpSkeleton from './MpSkeleton';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type Scope = 'all' | 'include' | 'exclude';

type Coupon = {
  id: number;
  code: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  product_scope: Scope;
  product_ids: number[];
  max_redemptions: number;
  times_redeemed: number;
  active: boolean;
  starts_at: string | null;
  expires_at: string | null;
};

type Draft = {
  id: number | null;
  code: string;
  discount_type: 'percent' | 'fixed';
  discount_value: string;
  product_scope: Scope;
  product_ids: number[];
  max_redemptions: string;
  active: boolean;
};

/**
 * "Meus cupons": o vendedor cria cupons de desconto que incidem só nos itens da
 * própria loja e cujo custo ele mesmo absorve no repasse. Form inline simples
 * (código, tipo, valor, limite de usos, ativo) + lista com exclusão.
 */
export default class MyCouponsPage extends Page {
  loading = true;
  hasStore = false;
  coupons: Coupon[] = [];
  saving = false;
  draft: Draft | null = null;
  // Produtos da própria loja para o escopo do cupom.
  products: Array<{ id: number; name: string }> = [];
  productsLoaded = false;
  productFilter = '';

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    if (!loginGuard()) return;
    this.load();
    this.loadProducts();
  }

  async loadProducts() {
    try {
      const r = await apiPreload('my_products', '/marketplace/my/products');
      this.products = (r.data ?? []).map((p: any) => ({ id: Number(p.id), name: String(p.name) }));
    } catch {
      this.products = [];
    }
    this.productsLoaded = true;
    m.redraw();
  }

  toggleProduct(id: number, on: boolean) {
    if (!this.draft) return;
    if (on) {
      if (!this.draft.product_ids.includes(id)) this.draft.product_ids.push(id);
    } else {
      this.draft.product_ids = this.draft.product_ids.filter((x) => x !== id);
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.seller_coupons.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await apiPreload('my_coupons', '/marketplace/my/coupons');
      this.coupons = r.data ?? [];
      this.hasStore = !!r.meta?.has_store;
    } catch (e) {
      this.coupons = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  newDraft(): Draft {
    return {
      id: null,
      code: '',
      discount_type: 'percent',
      discount_value: '',
      product_scope: 'all',
      product_ids: [],
      max_redemptions: '0',
      active: true,
    };
  }

  editDraft(c: Coupon): Draft {
    return {
      id: c.id,
      code: c.code,
      discount_type: c.discount_type,
      discount_value: String(c.discount_value),
      product_scope: c.product_scope || 'all',
      product_ids: Array.isArray(c.product_ids) ? c.product_ids.slice() : [],
      max_redemptions: String(c.max_redemptions),
      active: c.active,
    };
  }

  async save() {
    if (!this.draft) return;
    const d = this.draft;
    const payload = {
      code: d.code.trim().toUpperCase(),
      discount_type: d.discount_type,
      discount_value: parseFloat(d.discount_value || '0'),
      product_scope: d.product_scope,
      product_ids: d.product_ids,
      max_redemptions: parseInt(d.max_redemptions || '0', 10),
      active: d.active,
    };
    this.saving = true;
    try {
      if (d.id) {
        await api('PATCH', `/marketplace/my/coupons/${d.id}`, payload);
      } else {
        await api('POST', '/marketplace/my/coupons', payload);
      }
      this.draft = null;
      await this.load();
    } catch (e: any) {
      const code = e?.response?.error ?? 'save_failed';
      app.alerts.show({ type: 'error' }, this.t('errors.' + code));
    } finally {
      this.saving = false;
      m.redraw();
    }
  }

  async remove(c: Coupon) {
    if (!confirm(extractText(this.t('confirm_delete', { code: c.code })))) return;
    try {
      await api('DELETE', `/marketplace/my/coupons/${c.id}`);
      await this.load();
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('errors.save_failed'));
    }
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));

    return (
      <div className="MpAccount MpCoupons">
        {MpNavHelper()}
        <header className="MpAccount-header">
          <div className="MpAccount-headerTitle">
            <h1>{this.t('title')}</h1>
          </div>
          <LinkButton className="Button" href={app.route('marketplace.store')} icon="fas fa-arrow-left">
            {this.t('back_to_store')}
          </LinkButton>
        </header>

        <section className="MpAccount-section">
          {this.loading ? (
            <MpSkeleton count={3} />
          ) : !this.hasStore ? (
            <p className="MpWishlist-empty">{this.t('no_store')}</p>
          ) : (
            <>
              {this.draft ? (
                this.renderForm()
              ) : (
                <Button className="Button Button--primary MpCoupons-new" icon="fas fa-plus" onclick={() => (this.draft = this.newDraft())}>
                  {this.t('new')}
                </Button>
              )}
              {this.coupons.length === 0 && !this.draft ? (
                <p className="MpWishlist-empty">{this.t('empty')}</p>
              ) : (
                <div className="MpCoupons-list">{this.coupons.map((c) => this.renderRow(c))}</div>
              )}
            </>
          )}
        </section>
      </div>
    );
  }

  /** Escopo de produto: seletor + lista filtrável dos produtos da loja. */
  renderProductScope(d: Draft) {
    const q = this.productFilter.trim().toLowerCase();
    const filtered = q ? this.products.filter((p) => p.name.toLowerCase().includes(q)) : this.products;
    return (
      <div className="MpCoupons-scope">
        <label>
          {this.t('field_scope') || 'Onde o cupom vale'}
          <select className="FormControl" value={d.product_scope} onchange={(e: any) => (d.product_scope = e.target.value)}>
            <option value="all">{this.t('scope_all') || 'Todos os meus produtos'}</option>
            <option value="include">{this.t('scope_include') || 'Apenas os selecionados'}</option>
            <option value="exclude">{this.t('scope_exclude') || 'Todos, exceto os selecionados'}</option>
          </select>
        </label>
        {d.product_scope !== 'all' && (
          <div className="MpCoupons-products">
            <input
              className="FormControl"
              placeholder={(extractText(this.t('filter_products')) as string) || 'Filtrar produtos…'}
              value={this.productFilter}
              oninput={(e: any) => (this.productFilter = e.target.value)}
            />
            <div className="MpCouponProducts">
              {!this.productsLoaded ? (
                <p className="MpCoupons-hint">{this.t('loading') || 'Carregando…'}</p>
              ) : filtered.length === 0 ? (
                <p className="MpCoupons-hint">{this.t('no_products') || 'Nenhum produto.'}</p>
              ) : (
                filtered.map((p) => (
                  <label className="MpCouponProducts-item" key={p.id}>
                    <input type="checkbox" checked={d.product_ids.includes(p.id)} onchange={(e: any) => this.toggleProduct(p.id, e.target.checked)} />
                    <span>{p.name}</span>
                  </label>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  renderForm() {
    const d = this.draft!;
    return (
      <div className="MpCoupons-form">
        <div className="MpCoupons-formRow">
          <label>
            {this.t('field_code')}
            <input className="FormControl" value={d.code} maxlength={60} placeholder="PROMO10" oninput={(e: any) => (d.code = e.target.value)} />
          </label>
          <label>
            {this.t('field_type')}
            <select
              className="FormControl"
              value={d.discount_type}
              onchange={(e: any) => (d.discount_type = e.target.value)}
              aria-label={extractText(this.t('field_type'))}
            >
              <option value="percent">{this.t('type_percent')}</option>
              <option value="fixed">{this.t('type_fixed')}</option>
            </select>
          </label>
          <label>
            {this.t('field_value')}
            <input
              className="FormControl"
              type="number"
              min="0"
              step="0.01"
              value={d.discount_value}
              oninput={(e: any) => (d.discount_value = e.target.value)}
            />
          </label>
          <label>
            {this.t('field_max')}
            <input
              className="FormControl"
              type="number"
              min="0"
              step="1"
              value={d.max_redemptions}
              oninput={(e: any) => (d.max_redemptions = e.target.value)}
            />
          </label>
          <label className="MpCoupons-check">
            <input type="checkbox" checked={d.active} onchange={(e: any) => (d.active = e.target.checked)} /> {this.t('field_active')}
          </label>
        </div>
        <p className="MpCoupons-hint">{this.t('scope_hint')}</p>
        {this.renderProductScope(d)}
        <div className="MpCoupons-formActions">
          <Button className="Button Button--primary" loading={this.saving} onclick={() => this.save()}>
            {this.t('save')}
          </Button>
          <Button className="Button" disabled={this.saving} onclick={() => (this.draft = null)}>
            {this.t('cancel')}
          </Button>
        </div>
      </div>
    );
  }

  renderRow(c: Coupon) {
    const value = c.discount_type === 'percent' ? `${c.discount_value}%` : formatMoney(c.discount_value);
    const uses = c.max_redemptions > 0 ? `${c.times_redeemed}/${c.max_redemptions}` : String(c.times_redeemed);
    return (
      <div className={'MpCoupons-row' + (c.active ? '' : ' is-inactive')} key={c.id}>
        <div className="MpCoupons-rowMain">
          <code className="MpCoupons-code">{c.code}</code>
          <span className="MpCoupons-value">{value}</span>
          {!c.active && <span className="MpCoupons-badge">{this.t('inactive')}</span>}
        </div>
        <div className="MpCoupons-rowMeta">
          <span>{this.t('uses', { count: uses })}</span>
        </div>
        <div className="MpCoupons-rowActions">
          <Button
            className="Button Button--icon"
            icon="fas fa-pen"
            onclick={() => (this.draft = this.editDraft(c))}
            title={extractText(this.t('edit'))}
          />
          <Button className="Button Button--icon" icon="fas fa-trash" onclick={() => this.remove(c)} title={extractText(this.t('delete'))} />
        </div>
      </div>
    );
  }
}
