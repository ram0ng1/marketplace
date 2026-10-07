import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import MpSkeleton from './MpSkeleton';
import extractText from 'flarum/common/utils/extractText';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { cartStore } from '../../common/utils/cartStore';
import { cartAddFeedback } from '../../common/utils/cartAddFeedback';
import { formatMoney } from '../../common/utils/currency';
import { productUrl } from '../../common/utils/productUrl';
import { MpNavHelper } from './MpNavHelper';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

type ProductInBundle = {
  id: number;
  name: string;
  slug: string | null;
  package_name: string | null;
  type: 'physical' | 'digital' | 'service';
  image: string | null;
  price: number;
  description: string | null;
  category: { id: number; name: string; slug: string } | null;
  quantity: number;
};

type Bundle = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  price: number;
  products_total: number;
  created_at: string | null;
  products: ProductInBundle[];
};

export default class BundlePage extends Page {
  bundle: Bundle | null = null;
  loading = true;
  adding = false;
  addedRecently = false;
  addedTimer: any = null;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpBundle-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.bundle.loading_title')) || 'Pacote');
    this.load();
  }

  onremove(vnode: any) {
    super.onremove(vnode);
    if (this.addedTimer) clearTimeout(this.addedTimer);
  }

  async load() {
    this.loading = true;
    m.redraw();
    const slug = m.route.param('slug');
    try {
      const r = await apiPreload('bundle', `/marketplace/bundles/${encodeURIComponent(slug)}`);
      this.bundle = r.data;
      if (this.bundle?.name) app.setTitle(this.bundle.name);
    } catch {
      this.bundle = null;
    }
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.bundle.' + k, vars);
  }

  async addToCart() {
    if (!this.bundle || this.adding) return;
    this.adding = true;
    if (this.addedTimer) clearTimeout(this.addedTimer);
    try {
      await cartStore.addBundle(this.bundle.id, 1);
      // Cart-icon bump no header (botão já tem feedback via addedRecently).
      cartAddFeedback.success(null);
      this.addedRecently = true;
      this.addedTimer = setTimeout(() => {
        this.addedRecently = false;
        m.redraw();
      }, 1400);
    } catch (e: any) {
      // Backend manda código + nome do produto culpado em alguns erros
      // (ex: "bundle_physical_disabled:Teste produto"). Quebra no `:`
      // pra mostrar mensagem clara em vez de "erro genérico".
      const raw = (e?.response?.error || '') as string;
      const [code, productName] = raw.split(':');
      const msg = this.t('error_' + (code || 'generic'), { product: productName || '' }) || this.t('add_error') || 'Erro ao adicionar pacote';
      app.alerts.show({ type: 'error' }, msg);
    } finally {
      this.adding = false;
      m.redraw();
    }
  }

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  iconFor(p: ProductInBundle): string {
    if (p.type === 'service') return 'fas fa-concierge-bell';
    if (p.package_name) return 'fab fa-php';
    if (p.type === 'digital') return 'fas fa-cloud-download-alt';
    return 'fas fa-box';
  }

  view() {
    if (this.loading) {
      return (
        <div className="MpBundle">
          {MpNavHelper()}
          <MpSkeleton variant="bundle" />
        </div>
      );
    }
    if (!this.bundle) {
      return (
        <div className="MpBundle">
          {MpNavHelper()}
          <div className="MpBundle-notFound">
            <i className="fas fa-exclamation-circle" />
            <p>{this.t('not_found') || 'Pacote não encontrado'}</p>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
              <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
            </a>
          </div>
        </div>
      );
    }

    const b = this.bundle;
    const savings = b.products_total - b.price;
    const pct = b.products_total > 0 ? Math.round((savings / b.products_total) * 100) : 0;
    const color = this.colorFor(b.name);

    return (
      <div className="MpBundle">
        {MpNavHelper()}

        <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBundle-back">
          <i className="fas fa-chevron-left" /> {this.t('back_to_store') || 'Voltar à loja'}
        </a>

        {/* Hero do pacote */}
        <header className="MpBundle-hero">
          <div className="MpBundle-heroIcon" style={{ '--mp-icon-bg': color + '22', '--mp-icon-fg': color } as any}>
            {b.image ? <img {...mpImage(b.image, 'lg')} alt={b.name} /> : <i className="fas fa-boxes" />}
          </div>
          <div className="MpBundle-heroBody">
            <div className="MpBundle-heroChips">
              <span className="MpChip MpChip--ot">
                <i className="fas fa-boxes" /> {this.t('chip') || 'Pacote'}
              </span>
              {savings > 0 && (
                <span className="MpChip MpChip--save">
                  <i className="fas fa-tag" /> −{pct}% {this.t('off') || 'OFF'}
                </span>
              )}
              <span className="MpChip">
                <i className="fas fa-cubes" /> {b.products.length} {this.t('items') || 'produtos'}
              </span>
            </div>
            <h1 className="MpBundle-heroTitle">{b.name}</h1>
            {b.description && <p className="MpBundle-heroDesc">{b.description}</p>}

            <div className="MpBundle-heroPrice">
              {savings > 0 && <span className="MpBundle-heroPrice-list">{formatMoney(b.products_total)}</span>}
              <strong className="MpBundle-heroPrice-final">{formatMoney(b.price)}</strong>
              {savings > 0 && (
                <span className="MpBundle-heroPrice-save">
                  {this.t('save', { amount: formatMoney(savings) }) || `Economize ${formatMoney(savings)}`}
                </span>
              )}
            </div>

            <button
              type="button"
              className={'MpBtn ' + (this.addedRecently ? 'MpBtn--success MpProduct-buyBtn--added' : 'MpBtn--primary') + ' MpBundle-buyBtn'}
              disabled={this.adding || this.addedRecently}
              onclick={() => this.addToCart()}
            >
              {this.addedRecently ? (
                <>
                  <i className="fas fa-check" /> {this.t('added') || 'Adicionado ao carrinho'}
                </>
              ) : (
                <>
                  <i className="fas fa-shopping-cart" /> {this.t('buy') || 'Comprar pacote'}
                </>
              )}
            </button>
          </div>
        </header>

        {/* Banner explicativo: o que ESPERAR ao comprar este bundle.
            Cliente desavisado pode pensar que é "uma compra só" — na
            verdade cada produto vira um item próprio com licença,
            download, acesso etc. Sem cobrança recorrente — bundles são
            sempre one-time (assinaturas são bloqueadas no admin). */}
        <section className="MpBundle-info">
          <i className="fas fa-info-circle" />
          <div>
            <strong>{this.t('info_title') || 'O que você recebe'}</strong>
            <p>
              {this.t('info_body') ||
                'Compra única - sem renovação automática. Você recebe acesso individual a cada produto: chave de licença Composer, download de arquivo digital ou acesso a serviço, conforme o tipo. Cada item aparece separadamente em "Pedidos", "Downloads" e "Pacotes Composer".'}
            </p>
          </div>
        </section>

        {/* Lista de produtos do pacote */}
        <section className="MpBundle-section">
          <h2 className="MpBundle-sectionTitle">
            <i className="fas fa-list" /> {this.t('whats_inside') || 'O que está incluso'}
          </h2>
          <div className="MpBundle-productGrid">{b.products.map((p) => this.renderProductCard(p))}</div>
        </section>
      </div>
    );
  }

  renderProductCard(p: ProductInBundle) {
    const color = this.colorFor(p.name);
    return (
      <a href={productUrl(p as any)} config={m.route.link} className="MpShop-card MpBundle-productCard" key={p.id}>
        <div className="MpShop-cardHead">
          <div className="MpShop-cardIcon" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}>
            {p.image ? <img {...mpImage(p.image)} alt="" loading="lazy" /> : <i className={this.iconFor(p)} />}
          </div>
          <div className="MpShop-cardMain">
            <h3 className="MpShop-cardTitle">{p.name}</h3>
            <div className="MpShop-cardChips">
              {p.package_name && (
                <span className="MpChip MpChip--ot">
                  {/* eslint-disable-next-line i18n/no-hardcoded-text -- "Composer" é nome de produto */}
                  <i className="fab fa-php" /> Composer
                </span>
              )}
              {p.type === 'service' && (
                <span className="MpChip MpChip--ot">
                  <i className="fas fa-concierge-bell" /> {this.t('service') || 'Serviço'}
                </span>
              )}
              {p.quantity > 1 && <span className="MpChip">×{p.quantity}</span>}
            </div>
          </div>
          <div className="MpShop-priceBtn">{formatMoney(p.price)}</div>
        </div>
        <p className="MpShop-cardDesc">{p.description || this.t('no_description') || 'Sem descrição.'}</p>
        <div className="MpShop-cardFoot">
          <span className="MpShop-cardCategory">{p.category?.name ?? ''}</span>
          <span className="MpShop-cardDetails">
            {this.t('view_details') || 'Ver detalhes'} <i className="fas fa-chevron-right" />
          </span>
        </div>
      </a>
    );
  }
}
