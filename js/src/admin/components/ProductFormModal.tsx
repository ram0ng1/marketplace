import app from 'flarum/admin/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';
import { confirmAsync } from '../../common/components/confirmAsync';

/** ISO 8601 (UTC, do backend) → valor de <input type="datetime-local"> no fuso do navegador. */
function isoToLocalInput(iso: unknown): string | null {
  if (!iso || typeof iso !== 'string') return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * datetime-local (fuso do navegador) → ISO 8601 em UTC. O servidor roda em
 * UTC; mandar o valor cru fazia uma promoção "começando agora" só valer horas
 * depois (diferença de fuso).
 */
function localInputToIso(local: string | null): string | null {
  if (!local) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Categoria mínima necessária no select; campos extras vêm livres do backend. */
export type CategoryRef = { id: number; name: string };

/**
 * Shape do produto recebido em `attrs.product` (edição) — qualquer campo extra
 * do backend é tolerado via `[key: string]: unknown`. Mantemos só o que a modal
 * realmente lê para preservar autocomplete sem brigar com a API.
 */
export type ProductAttrs = {
  id?: number;
  download_limit?: number;
  package_name?: string | null;
  file_path?: string | null;
  original_filename?: string | null;
  image?: string | null;
  screenshots?: string[];
  version_updated_at?: string | null;
  [key: string]: unknown;
};

interface Attrs extends IInternalModalAttrs {
  product: ProductAttrs | null;
  categories: CategoryRef[];
  onSaved: () => void;
}

type Visibility = 'public' | 'private';
type BillingCycle = 'one_time' | 'monthly' | 'yearly';
/** 'book' é açúcar de UI para um produto digital ligado a um livro. */
type ProductType = 'physical' | 'digital' | 'service' | 'course' | 'book';

/** Estado do formulário do modal; espelha os campos do `products` no backend. */
type ProductForm = {
  name: string;
  category_id: number;
  price: number;
  shipping_cost: number;
  stock: number;
  type: ProductType;
  description: string;
  features: string;
  active: boolean;
  is_open_source: boolean;
  featured: boolean;
  order_bump: boolean;
  tags: string;
  is_saas: boolean;
  unique_per_buyer: boolean;
  manual_activation: boolean;
  version: string;
  changelog: string;
  package_name: string;
  package_encrypt: boolean;
  course_id: number | null;
  discussion_id: number | null;
  book_authors: string;
  book_format: string;
  book_language: string;
  github_repo?: string | null;
  github_permission?: string | null;
  billing_cycle: BillingCycle;
  stripe_price_id: string;
  price_yearly: number | null;
  extended_price: number | null;
  sale_price: number | null;
  sale_active: boolean;
  sale_starts_at: string | null;
  sale_ends_at: string | null;
  stripe_price_id_yearly: string;
  screenshots: string[];
  visibility: Visibility;
  grants_group_id: number | null;
  plan_premium_bump: boolean;
  plan_webhook_url: string;
  image?: string | null;
  file_path?: string | null;
  original_filename?: string | null;
  version_updated_at?: string | null;
};

type ActivationField = {
  id?: number;
  label: string;
  type?: string;
  required?: boolean;
  prompt_at_checkout?: boolean;
  instruction_image_path?: string | null;
  instruction_image_url?: string | null;
};

type VersionRow = {
  id: number;
  version: string;
  changelog: string | null;
  released_at: string | null;
  file_path: string | null;
  file_size: number;
  is_current: boolean;
};

type PoolAsset = {
  id: number;
  filename: string;
  file_size: number;
  claimed: boolean;
  claimed_at: string | null;
  order_id?: number | null;
};

type PoolState = {
  available: number;
  claimed: number;
  total: number;
  assets: PoolAsset[];
};

type TabKey = 'basic' | 'media' | 'delivery' | 'pool' | 'billing' | 'versions' | 'course' | 'book';

export default class ProductFormModal extends Modal<Attrs> {
  form: ProductForm = {
    name: '',
    category_id: 0,
    price: 0,
    shipping_cost: 0,
    stock: 0,
    type: 'physical',
    description: '',
    features: '',
    active: true,
    is_open_source: false,
    featured: false,
    order_bump: false,
    tags: '',
    is_saas: false,
    unique_per_buyer: false,
    manual_activation: false,
    version: '',
    changelog: '',
    package_name: '',
    package_encrypt: true,
    course_id: null,
    discussion_id: null,
    book_authors: '',
    book_format: 'ebook',
    book_language: '',
    github_repo: '',
    github_permission: 'pull',
    billing_cycle: 'one_time',
    stripe_price_id: '',
    price_yearly: null,
    extended_price: null,
    sale_price: null,
    sale_active: false,
    sale_starts_at: null,
    sale_ends_at: null,
    stripe_price_id_yearly: '',
    screenshots: [],
    visibility: 'public',
    grants_group_id: null,
    plan_premium_bump: false,
    plan_webhook_url: '',
  };
  saving = false;
  groups: Array<{ id: number; nameSingular: string }> = [];
  groupsLoaded = false;
  deletingFile = false;
  activationFields: ActivationField[] = [];
  activationFieldsLoaded = false;
  actFieldsSaving = false;
  versionsLoaded = false;
  versions: VersionRow[] = [];
  editingVersion: string | null = null;
  editingChangelog = '';
  digitalFile: File | null = null;
  imageFile: File | null = null;
  imagePreview: string | null = null;
  downloadLimit = 5;
  composerEnabled = false;
  activeTab: TabKey = 'basic';
  dragOver: 'image' | 'digital' | null = null;
  assetsPool: PoolState | null = null;
  assetsLoading = false;
  poolUploading = false;
  poolFiles: File[] = [];
  courses: Array<{ id: number; title: string }> = [];
  importingGithub = false;
  githubRepos: string[] = [];
  githubReposLoaded = false;
  githubReposLoading = false;

  oninit(vnode: Mithril.Vnode<Attrs, this>) {
    super.oninit(vnode);
    if (this.attrs.product) {
      Object.assign(this.form, this.attrs.product);
      this.form.tags = ((this.attrs.product as any).tags_text as string) ?? '';
      this.form.sale_active = !!(this.attrs.product as any).sale_active;
      this.form.sale_starts_at = isoToLocalInput(this.attrs.product.sale_starts_at);
      this.form.sale_ends_at = isoToLocalInput(this.attrs.product.sale_ends_at);
      this.downloadLimit = Number(this.attrs.product.download_limit) || 5;
      this.composerEnabled = !!this.attrs.product.package_name;
      // Produto com book_id é, na UI, do tipo "Livro" (digital por baixo).
      if (this.attrs.product.book_id) {
        this.form.type = 'book';
        const book = this.attrs.product.book as { authors?: string | null; format?: string | null; language?: string | null } | null | undefined;
        this.form.book_authors = book?.authors || '';
        this.form.book_format = book?.format || 'ebook';
        this.form.book_language = book?.language || '';
      }
    } else if (this.attrs.categories.length) {
      this.form.category_id = this.attrs.categories[0].id;
    }
    this.loadCourses();
    this.loadGroups();
  }

  async loadCourses() {
    try {
      const r = await api('GET', '/marketplace/admin/courses');
      this.courses = (r.data ?? []).map((c: any) => ({ id: c.id, title: c.title }));
      m.redraw();
    } catch {
      this.courses = [];
    }
  }

  async loadGroups() {
    try {
      const groups = (await app.store.find('groups')) as unknown as any[];
      this.groups = (groups || []).filter((g: any) => Number(g.id()) !== 2).map((g: any) => ({ id: Number(g.id()), nameSingular: g.nameSingular() }));
      this.groupsLoaded = true;
      m.redraw();
    } catch {
      this.groups = [];
      this.groupsLoaded = true;
    }
  }

  className() {
    return 'Modal--large MpAdminModal MarketplaceProductModal';
  }

  title() {
    return this.attrs.product
      ? app.translator.trans('ramon-marketplace.admin.products.edit')
      : app.translator.trans('ramon-marketplace.admin.products.new');
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.products.' + k, vars);
  }

  /** Estado da promoção calculado a partir do form (espelha Product::saleStatus). */
  saleStatusText() {
    if (!this.form.sale_active) return this.t('sale_active_hint');
    const sale = this.form.sale_price;
    if (sale == null || sale <= 0 || sale >= Number(this.form.price)) return this.t('sale_status_missing_price');
    const now = Date.now();
    const fmt = (v: string) => new Date(v).toLocaleString();
    const starts = this.form.sale_starts_at ? new Date(this.form.sale_starts_at).getTime() : null;
    const ends = this.form.sale_ends_at ? new Date(this.form.sale_ends_at).getTime() : null;
    if (ends != null && now > ends) return this.t('sale_status_ended', { date: fmt(this.form.sale_ends_at as string) });
    if (starts != null && now < starts) return this.t('sale_status_scheduled', { date: fmt(this.form.sale_starts_at as string) });
    if (ends != null) return this.t('sale_status_active_until', { date: fmt(this.form.sale_ends_at as string) });
    return this.t('sale_status_active');
  }

  /**
   * Visibilidade dinâmica das abas, baseada nas características do produto:
   *  - Básico/Mídia/Faturamento: sempre visíveis
   *  - Entrega: digital (sem ser SÓ pool) ou serviço — entrega tradicional
   *    (arquivo único, composer). Se o produto é APENAS pool, não há
   *    "entrega tradicional", então some.
   *  - Pool: só digital com toggle unique_per_buyer ligado (ou prestes a ligar)
   *  - Versões: só faz sentido pra pacotes Composer (que têm histórico de
   *    versões). Digital sem package_name não usa esse fluxo.
   */
  tabVisibility() {
    // Livro é digital por baixo: herda entrega/pool, mais a aba "Livro".
    const isBook = this.form.type === 'book';
    const isDigital = this.form.type === 'digital' || isBook;
    const isService = this.form.type === 'service';
    const isCourse = this.form.type === 'course';
    const isPool = isDigital && !!this.form.unique_per_buyer;
    const isComposer = isDigital && !!this.form.package_name;
    return {
      isDigital,
      isService,
      isCourse,
      isBook,
      isPool,
      isComposer,
      // Entrega: digital/livro regular (não-pool) ou serviço. Pool puro e curso não usam.
      showDelivery: (isDigital && !isPool) || isService,
      // Pool: só pra produto digital/livro
      showPool: isDigital,
      // Versões: só pra pacote Composer (versionamento só faz sentido aí)
      showVersions: isComposer && !isPool,
      // Curso: aba dedicada para vincular o conteúdo do curso
      showCourse: isCourse,
      // Livro: aba dedicada com os metadados do livro
      showBook: isBook,
    };
  }

  content() {
    const v = this.tabVisibility();
    return [
      this.renderTabs(),
      <div key="panel">
        {this.activeTab === 'basic' && this.renderBasic()}
        {this.activeTab === 'media' && this.renderMedia()}
        {this.activeTab === 'delivery' && v.showDelivery && this.renderDelivery()}
        {this.activeTab === 'course' && v.showCourse && this.renderCourseTab()}
        {this.activeTab === 'book' && v.showBook && this.renderBookTab()}
        {this.activeTab === 'pool' && v.showPool && this.renderPool()}
        {this.activeTab === 'billing' && this.renderBilling()}
        {this.activeTab === 'versions' && v.showVersions && this.renderVersion()}
      </div>,
      this.renderFooter(),
    ];
  }

  renderTabs() {
    const v = this.tabVisibility();

    type TabDef = { k: TabKey; icon: string; label: string; show: boolean };
    const tabs: TabDef[] = (
      [
        { k: 'basic' as TabKey, icon: 'fa-info-circle', label: (this.t('tab_basic') as unknown as string) || 'Básico', show: true },
        { k: 'media' as TabKey, icon: 'fa-image', label: (this.t('tab_media') as unknown as string) || 'Mídia', show: true },
        {
          k: 'delivery' as TabKey,
          icon: 'fa-cloud-download-alt',
          label: (this.t('tab_delivery') as unknown as string) || 'Entrega',
          show: v.showDelivery,
        },
        { k: 'course' as TabKey, icon: 'fa-graduation-cap', label: (this.t('tab_course') as unknown as string) || 'Curso', show: v.showCourse },
        { k: 'book' as TabKey, icon: 'fa-book', label: (this.t('tab_book') as unknown as string) || 'Livro', show: v.showBook },
        { k: 'pool' as TabKey, icon: 'fa-layer-group', label: (this.t('tab_pool') as unknown as string) || 'Pool', show: v.showPool },
        { k: 'billing' as TabKey, icon: 'fa-credit-card', label: (this.t('tab_billing') as unknown as string) || 'Faturamento', show: true },
        { k: 'versions' as TabKey, icon: 'fa-code-branch', label: (this.t('tab_versions') as unknown as string) || 'Versões', show: v.showVersions },
      ] as TabDef[]
    ).filter((t) => t.show);

    // Se a aba ativa virou invisível (admin trocou tipo/flag), fallback pra basic
    if (!tabs.find((t) => t.k === this.activeTab)) {
      this.activeTab = 'basic';
    }

    return (
      <div className="MarketplaceProductModal-tabs" key="tabs">
        {tabs.map((tab) => (
          <button key={tab.k} type="button" className={this.activeTab === tab.k ? 'active' : ''} onclick={() => (this.activeTab = tab.k)}>
            <i className={`fas ${tab.icon}`} />
            {tab.label}
          </button>
        ))}
      </div>
    );
  }

  renderBasic() {
    return (
      <div className="MarketplaceProductModal-panel">
        <h4>{this.t('section_basic_title')}</h4>
        <p className="helpText">{this.t('section_basic_hint')}</p>

        <div className="MarketplaceTypeChooser">
          {/* Admin sempre vê todos os tipos. Os toggles em Settings só
              controlam o que o cliente VÊ na loja — não o que o admin
              pode criar. Ex: ticket-only store ainda precisa criar
              produto digital + ligar pool. */}
          {this.renderTypeOption('physical', 'fa-box', this.t('type_physical_title'), this.t('type_physical_hint'))}
          {this.renderTypeOption('digital', 'fa-cloud-download-alt', this.t('type_digital_title'), this.t('type_digital_hint'))}
          {this.renderTypeOption('service', 'fa-concierge-bell', this.t('type_service_title'), this.t('type_service_hint'))}
          {this.renderTypeOption('course', 'fa-graduation-cap', this.t('type_course_title'), this.t('type_course_hint'))}
          {this.renderTypeOption('book', 'fa-book', this.t('type_book_title'), this.t('type_book_hint'))}
        </div>

        <div className="Form-group">
          <label>{this.t('name')}</label>
          <input
            className="FormControl"
            value={this.form.name}
            placeholder={this.t('name_placeholder') as unknown as string}
            oninput={(e: InputEvent) => (this.form.name = (e.target as HTMLInputElement).value)}
          />
        </div>

        <div className="MarketplaceAdmin-row2">
          <div className="Form-group">
            <label>{this.t('category')}</label>
            <select
              className="FormControl"
              value={this.form.category_id}
              onchange={(e: Event) => (this.form.category_id = Number((e.target as HTMLSelectElement).value))}
            >
              {this.attrs.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="Form-group">
            <label>{this.t('price')}</label>
            <input
              className="FormControl"
              type="number"
              step="0.01"
              min="0"
              value={this.form.price}
              oninput={(e: InputEvent) => (this.form.price = Number((e.target as HTMLInputElement).value))}
            />
          </div>
          <div className="Form-group">
            <label>{this.t('extended_price')}</label>
            <input
              className="FormControl"
              type="number"
              step="0.01"
              min="0"
              value={this.form.extended_price ?? ''}
              oninput={(e: InputEvent) => {
                const v = (e.target as HTMLInputElement).value;
                this.form.extended_price = v === '' ? null : Number(v);
              }}
            />
            <small className="helpText">{this.t('extended_price_hint')}</small>
          </div>
          <div className="Form-group">
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={this.form.sale_active}
                onchange={(e: Event) => (this.form.sale_active = (e.target as HTMLInputElement).checked)}
              />
              <span className="MarketplaceToggle-track" />
              <span className="MarketplaceToggle-label">
                {this.t('sale_active')}
                <small>{this.saleStatusText()}</small>
              </span>
            </label>
          </div>
          <div className="Form-group">
            <label>{this.t('sale_price')}</label>
            <input
              className="FormControl"
              type="number"
              step="0.01"
              min="0"
              value={this.form.sale_price ?? ''}
              oninput={(e: InputEvent) => {
                const v = (e.target as HTMLInputElement).value;
                this.form.sale_price = v === '' ? null : Number(v);
              }}
            />
            <small className="helpText">{this.t('sale_price_hint')}</small>
          </div>
          <div className="Form-group MpForm-inline2">
            <div>
              <label>{this.t('sale_starts_at')}</label>
              <input
                className="FormControl"
                type="datetime-local"
                value={this.form.sale_starts_at ?? ''}
                oninput={(e: InputEvent) => (this.form.sale_starts_at = (e.target as HTMLInputElement).value || null)}
              />
            </div>
            <div>
              <label>{this.t('sale_ends_at')}</label>
              <input
                className="FormControl"
                type="datetime-local"
                value={this.form.sale_ends_at ?? ''}
                oninput={(e: InputEvent) => (this.form.sale_ends_at = (e.target as HTMLInputElement).value || null)}
              />
            </div>
          </div>
        </div>

        {this.form.type === 'physical' && (
          <div className="MarketplaceAdmin-row2">
            <div className="Form-group">
              <label>{this.t('shipping')}</label>
              <input
                className="FormControl"
                type="number"
                step="0.01"
                min="0"
                value={this.form.shipping_cost}
                oninput={(e: InputEvent) => (this.form.shipping_cost = Number((e.target as HTMLInputElement).value))}
              />
              <small className="helpText">{this.t('shipping_hint')}</small>
            </div>
            <div className="Form-group">
              <label>{this.t('stock')}</label>
              <input
                className="FormControl"
                type="number"
                min="0"
                value={this.form.stock}
                oninput={(e: InputEvent) => (this.form.stock = Number((e.target as HTMLInputElement).value))}
              />
            </div>
          </div>
        )}

        <div className="Form-group">
          <label>{this.t('description')}</label>
          <textarea
            className="FormControl"
            rows="4"
            placeholder={this.t('description_placeholder') as unknown as string}
            value={this.form.description || ''}
            oninput={(e: InputEvent) => (this.form.description = (e.target as HTMLTextAreaElement).value)}
          />
        </div>

        <div className="Form-group">
          <label>{this.t('features')}</label>
          <textarea
            className="FormControl"
            rows="3"
            placeholder={this.t('features_placeholder') as unknown as string}
            value={this.form.features || ''}
            oninput={(e: InputEvent) => (this.form.features = (e.target as HTMLTextAreaElement).value)}
          />
          <small className="helpText">{this.t('features_hint')}</small>
        </div>

        <div className="Form-group">
          <label className="MarketplaceToggle">
            <input type="checkbox" checked={this.form.active} onchange={(e: Event) => (this.form.active = (e.target as HTMLInputElement).checked)} />
            <span className="MarketplaceToggle-track" />
            <span className="MarketplaceToggle-label">
              {this.t('active')}
              <small>{this.t('active_hint')}</small>
            </span>
          </label>
        </div>

        {this.form.type === 'digital' && (
          <div className="Form-group">
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={this.form.is_open_source}
                onchange={(e: Event) => (this.form.is_open_source = (e.target as HTMLInputElement).checked)}
              />
              <span className="MarketplaceToggle-track" />
              <span className="MarketplaceToggle-label">
                {this.t('open_source')}
                <small>{this.t('open_source_hint')}</small>
              </span>
            </label>
          </div>
        )}

        <div className="Form-group">
          <label className="MarketplaceToggle">
            <input
              type="checkbox"
              checked={this.form.featured}
              onchange={(e: Event) => (this.form.featured = (e.target as HTMLInputElement).checked)}
            />
            <span className="MarketplaceToggle-track" />
            <span className="MarketplaceToggle-label">
              {this.t('featured')}
              <small>{this.t('featured_hint')}</small>
            </span>
          </label>
        </div>

        <div className="Form-group">
          <label className="MarketplaceToggle">
            <input
              type="checkbox"
              checked={this.form.order_bump}
              onchange={(e: Event) => (this.form.order_bump = (e.target as HTMLInputElement).checked)}
            />
            <span className="MarketplaceToggle-track" />
            <span className="MarketplaceToggle-label">
              {this.t('order_bump')}
              <small>{this.t('order_bump_hint')}</small>
            </span>
          </label>
        </div>

        <div className="Form-group">
          <label>{this.t('tags')}</label>
          <input
            className="FormControl"
            type="text"
            value={this.form.tags}
            placeholder={this.t('tags_placeholder') as unknown as string}
            oninput={(e: Event) => (this.form.tags = (e.target as HTMLInputElement).value)}
          />
          <small className="helpText">{this.t('tags_hint')}</small>
        </div>

        <div className="Form-group">
          <label>{this.t('visibility') || 'Visibilidade'}</label>
          <select
            className="FormControl"
            value={this.form.visibility || 'public'}
            onchange={(e: Event) => (this.form.visibility = (e.target as HTMLSelectElement).value as Visibility)}
          >
            <option value="public">{this.t('visibility_public') || 'Pública - aparece na loja'}</option>
            <option value="private">{this.t('visibility_private') || 'Privada - só por convite'}</option>
          </select>
          {this.form.visibility === 'private' && (
            <small className="helpText">
              {this.t('visibility_private_hint') || 'Não aparece na loja. Gere convites na aba Convites depois de salvar.'}
            </small>
          )}
        </div>

        <div className="Form-group">
          <label>{this.t('discussion_link') || 'Discussão vinculada (ID)'}</label>
          <input
            className="FormControl"
            type="number"
            min="0"
            value={this.form.discussion_id ?? ''}
            placeholder={(this.t('discussion_link_placeholder') as unknown as string) || 'ex.: 42'}
            oninput={(e: InputEvent) => {
              const v = (e.target as HTMLInputElement).value;
              this.form.discussion_id = v === '' ? null : Number(v);
            }}
          />
          <small className="helpText">
            {this.t('discussion_link_hint') ||
              'Ao subir este produto, a discussão vinculada também sobe ao topo do fórum. Deixe vazio para não vincular.'}
          </small>
        </div>

        <div className="Form-group MpPlanAdmin">
          <label>{this.t('plan_section') || 'Plano (tier) - acesso'}</label>
          <small className="helpText">
            {this.t('plan_hint') ||
              'Conceda um grupo do Flarum e/ou dispare um webhook externo enquanto o comprador tiver o plano ativo (compra única paga ou assinatura ativa). Aparece em /plans.'}
          </small>
          <select
            className="FormControl"
            value={String(this.form.grants_group_id ?? '')}
            onchange={(e: Event) => {
              const v = (e.target as HTMLSelectElement).value;
              this.form.grants_group_id = v ? Number(v) : null;
            }}
          >
            {[
              <option key="__static" value="">
                {this.t('plan_no_group') || '- Não concede grupo -'}
              </option>,
              ...this.groups.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.nameSingular}
                </option>
              )),
            ]}
          </select>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={this.form.plan_premium_bump}
              onchange={(e: Event) => (this.form.plan_premium_bump = (e.target as HTMLInputElement).checked)}
            />
            {this.t('plan_premium_bump') || 'Concede bump premium (assinantes sobem anúncios com mais frequência)'}
          </label>
          <input
            className="FormControl"
            type="url"
            placeholder="https://exemplo.com/webhook (opcional)"
            value={this.form.plan_webhook_url || ''}
            oninput={(e: InputEvent) => (this.form.plan_webhook_url = (e.target as HTMLInputElement).value)}
          />
          <small className="helpText">
            {this.t('plan_webhook_hint') || 'POST com o evento (activated ou cancelled) mais plan_id, user_id e username ao ativar/cancelar o plano.'}
          </small>
        </div>
      </div>
    );
  }

  renderTypeOption(type: ProductType, icon: string, title: any, hint: any) {
    return (
      <label className={`MarketplaceTypeChooser-opt ${this.form.type === type ? 'active' : ''}`}>
        <input
          type="radio"
          name="type"
          value={type}
          checked={this.form.type === type}
          onchange={() => {
            this.form.type = type;
            if (type === 'digital' || type === 'service' || type === 'course' || type === 'book') {
              this.form.shipping_cost = 0;
              this.form.stock = 0;
            }
            if (type === 'service') {
              // Serviço sempre assina
              if (this.form.billing_cycle === 'one_time') {
                this.form.billing_cycle = 'monthly';
              }
              // Serviço não tem pacote Composer
              this.form.package_name = '';
            }
            if (type === 'course') {
              // Curso é entregue como curso (sem arquivo/composer/pool).
              this.form.package_name = '';
              this.form.unique_per_buyer = false;
              this.form.is_saas = false;
            }
            if (type === 'book') {
              // Livro é digital "puro": entrega o arquivo, sem composer.
              this.form.package_name = '';
              this.form.is_saas = false;
            }
          }}
        />
        <span className="MarketplaceTypeChooser-icon">
          <i className={`fas ${icon}`} />
        </span>
        <span className="MarketplaceTypeChooser-text">
          <strong>{title}</strong>
          <small>{hint}</small>
        </span>
      </label>
    );
  }

  renderMedia() {
    const previewSrc = this.imagePreview || (this.form.image ? `/assets/marketplace/${this.form.image}` : null);
    return (
      <div className="MarketplaceProductModal-panel">
        <h4>{this.t('section_media_title')}</h4>
        <p className="helpText">{this.t('section_media_hint')}</p>

        {previewSrc ? (
          <div className="MarketplaceImagePreview">
            <div className="MarketplaceImagePreview-thumb">
              <img src={previewSrc} alt="" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{this.imageFile ? this.imageFile.name : this.form.image}</div>
              <small className="helpText">{this.imageFile ? this.formatSize(this.imageFile.size) : this.t('current_image')}</small>
              <div style={{ marginTop: 10 }}>
                <Button
                  className="Button Button--text"
                  icon="fas fa-trash"
                  onclick={() => {
                    this.imageFile = null;
                    this.imagePreview = null;
                    this.form.image = null;
                  }}
                >
                  {this.t('remove_image')}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`MarketplaceDropzone ${this.dragOver === 'image' ? 'dragover' : ''}`}
            ondragover={(e: DragEvent) => {
              e.preventDefault();
              this.dragOver = 'image';
            }}
            ondragleave={() => (this.dragOver = null)}
            ondrop={(e: DragEvent) => {
              e.preventDefault();
              this.dragOver = null;
              const f = e.dataTransfer?.files?.[0];
              if (f) this.setImage(f);
            }}
          >
            <input
              type="file"
              accept="image/*"
              onchange={(e: Event) => {
                const f = (e.target as HTMLInputElement).files?.[0];
                if (f) this.setImage(f);
              }}
            />
            <i className="fas fa-cloud-upload-alt MarketplaceDropzone-icon" />
            <div className="MarketplaceDropzone-title">
              {this.t('drop_or_click')} <strong>{this.t('choose_image')}</strong>
            </div>
            <div className="MarketplaceDropzone-hint">{this.t('image_hint')}</div>
          </div>
        )}

        {this.renderScreenshots()}
      </div>
    );
  }

  renderScreenshots() {
    // Screenshots só podem ser gerenciadas após o produto existir (precisa do ID)
    const productId = this.attrs.product?.id;
    if (!productId) {
      return (
        <div className="MarketplaceScreenshots" style={{ marginTop: 24 }}>
          <h4>{this.t('screenshots_title') || 'Screenshots'}</h4>
          <p className="helpText">{this.t('screenshots_after_save') || 'Salve o produto primeiro para poder anexar screenshots.'}</p>
        </div>
      );
    }

    const list: string[] = Array.isArray(this.form.screenshots) ? this.form.screenshots : [];

    return (
      <div className="MarketplaceScreenshots" style={{ marginTop: 28 }}>
        <h4>{this.t('screenshots_title') || 'Screenshots'}</h4>
        <p className="helpText">{this.t('screenshots_hint') || 'Adicione até 12 imagens extras (galeria da página do produto).'}</p>

        <div className="MarketplaceScreenshots-grid">
          {list.map((s) => (
            <div className="MarketplaceScreenshots-item" key={s}>
              <img src={`/assets/marketplace/${s}`} alt="" />
              <button
                type="button"
                className="MarketplaceScreenshots-remove"
                title={this.t('remove_screenshot') as unknown as string}
                onclick={() => this.removeScreenshot(s)}
              >
                <i className="fas fa-times" />
              </button>
            </div>
          ))}
          {list.length < 20 && (
            <label className="MarketplaceScreenshots-add">
              <input
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onchange={(e: Event) => {
                  const files = (e.target as HTMLInputElement).files;
                  if (files && files.length) this.addScreenshots(files);
                }}
              />
              <i className="fas fa-plus" />
              <span>{this.t('add_screenshot') || 'Adicionar'}</span>
            </label>
          )}
        </div>
      </div>
    );
  }

  async addScreenshots(files: FileList) {
    const productId = this.attrs.product?.id;
    if (!productId) return;
    const existing: string[] = Array.isArray(this.form.screenshots) ? this.form.screenshots : [];
    const maxSlots = 20 - existing.length;
    const toUpload = Array.from(files).slice(0, maxSlots);

    for (const file of toUpload) {
      const fd = new FormData();
      fd.append('file', file);
      try {
        const r = (await app.request({
          method: 'POST',
          url: app.forum.attribute('apiUrl') + `/marketplace/admin/products/${productId}/screenshots`,
          serialize: (x: unknown) => x,
          body: fd,
          // Upload não passa pelo wrapper (precisa de FormData cru), então
          // desliga aqui o alert padrão do core — ver common/utils/api.ts.
          errorHandler: () => true,
        } as any)) as { data: { screenshots: string[] } };
        this.form.screenshots = r.data.screenshots;
      } catch {
        app.alerts.show({ type: 'error' }, (this.t('screenshot_upload_error') as unknown as string) || 'Falha no upload');
      }
    }
    m.redraw();
  }

  async removeScreenshot(filename: string) {
    const productId = this.attrs.product?.id;
    if (!productId) return;
    const ok = await confirmAsync({
      title: (this.t('remove_screenshot_title') as unknown as string) || 'Remover imagem',
      message: (this.t('remove_screenshot_confirm') as unknown as string) || 'Remover esta imagem do produto?',
      confirmLabel: (this.t('remove_screenshot_action') as unknown as string) || 'Remover',
      danger: true,
    });
    if (!ok) return;
    try {
      const r = (await api('DELETE', `/marketplace/admin/products/${productId}/screenshots`, { filename })) as { data: { screenshots: string[] } };
      this.form.screenshots = r.data.screenshots;
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, (this.t('screenshot_remove_error') as unknown as string) || 'Falha ao remover');
    }
  }

  /**
   * Divide `vendor/nome` em partes para preencher os dois campos.
   * Sempre vendor-lowercase, nome-kebab. Vazios permitidos.
   */
  splitPackage(): { vendor: string; name: string } {
    const raw = String(this.form.package_name || '');
    if (!raw.includes('/')) return { vendor: raw, name: '' };
    const [vendor, ...rest] = raw.split('/');
    return { vendor, name: rest.join('/') };
  }

  setPackageVendor(v: string) {
    const vendor = this.sanitizePackageSegment(v);
    const { name } = this.splitPackage();
    this.form.package_name = vendor && name ? `${vendor}/${name}` : vendor || name ? `${vendor}${name ? '/' + name : ''}` : '';
  }

  setPackageName(n: string) {
    const name = this.sanitizePackageSegment(n);
    const { vendor } = this.splitPackage();
    this.form.package_name = vendor && name ? `${vendor}/${name}` : vendor || name ? `${vendor}${name ? '/' + name : ''}` : '';
  }

  sanitizePackageSegment(s: string): string {
    // Composer package names: lowercase letters, digits, -, _, .
    return String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\-_.]/g, '');
  }

  async loadActivationFields() {
    const productId = this.attrs.product?.id;
    if (!productId) return;
    this.activationFieldsLoaded = true;
    try {
      const r = await api('GET', `/marketplace/admin/activation-fields?product_id=${productId}`);
      this.activationFields = r.data ?? [];
    } catch {
      this.activationFields = [];
    }
    m.redraw();
  }

  async saveActivationFieldsNow(productId?: number) {
    const pid = productId ?? this.attrs.product?.id;
    if (!pid) return;
    this.actFieldsSaving = true;
    try {
      const r = await api('POST', `/marketplace/admin/activation-fields?product_id=${pid}`, {
        fields: this.activationFields.map((f, i) => ({
          id: f.id ?? undefined,
          label: f.label,
          type: f.type || 'text',
          required: !!f.required,
          prompt_at_checkout: !!f.prompt_at_checkout,
          sort_order: i,
        })),
      });
      // Preserva instruction_image_url temporário do client se backend ainda não tem
      // (caso de upload pendente). Por padrão, usa o que o servidor retornou.
      this.activationFields = r.data ?? [];
      app.alerts.show({ type: 'success' }, this.t('activation_fields_saved'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('activation_fields_error'));
    } finally {
      this.actFieldsSaving = false;
      m.redraw();
    }
  }

  actImageUploadingFieldIdx: number | null = null;

  async uploadActivationFieldImage(fieldIdx: number, file: File) {
    let field = this.activationFields[fieldIdx];
    if (!field) return;

    // Se ainda não foi salvo, salva primeiro pra ter ID.
    if (!field.id) {
      await this.saveActivationFieldsNow();
      field = this.activationFields[fieldIdx];
      if (!field?.id) {
        app.alerts.show({ type: 'error' }, this.t('activation_fields_error'));
        return;
      }
    }

    this.actImageUploadingFieldIdx = fieldIdx;
    m.redraw();
    const fd = new FormData();
    fd.append('file', file);
    try {
      const resp = await fetch(app.forum.attribute('apiUrl') + `/marketplace/admin/activation-field-image?field_id=${field.id}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': app.session.csrfToken },
        body: fd,
      });
      if (!resp.ok) throw new Error('upload_failed');
      const result = await resp.json();
      field.instruction_image_path = result.data.instruction_image_path;
      field.instruction_image_url = result.data.instruction_image_url;
      app.alerts.show({ type: 'success' }, this.t('activation_image_uploaded'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('activation_image_error'));
    } finally {
      this.actImageUploadingFieldIdx = null;
      m.redraw();
    }
  }

  renderActivationFieldsEditor() {
    const productId = this.attrs.product?.id;
    if (!productId) {
      return (
        <div className="helpText" style={{ marginTop: 8, paddingLeft: 4 }}>
          <i className="fas fa-info-circle" /> {this.t('activation_save_first')}
        </div>
      );
    }
    if (!this.activationFieldsLoaded) {
      this.loadActivationFields();
      return (
        <div className="helpText" style={{ marginTop: 8 }}>
          <i className="fas fa-circle-notch fa-spin" />
        </div>
      );
    }
    const fields = this.activationFields;
    return (
      <div className="MpActFieldsEditor">
        <div className="MpActFieldsEditor-header">
          <strong>{this.t('activation_fields_title')}</strong>
          <p className="helpText">{this.t('activation_fields_hint')}</p>
        </div>

        {fields.length === 0 && (
          <div className="MpActFieldsEditor-empty">
            <i className="fas fa-inbox" />
            <span>{this.t('activation_fields_empty') || 'Nenhum campo definido ainda.'}</span>
          </div>
        )}

        {fields.map((f: any, i: number) => (
          <div className="MpActField" key={i}>
            <div className="MpActField-row">
              <div className="MpActField-grow">
                <label className="MpActField-mini-label">{this.t('activation_field_label')}</label>
                <input
                  className="FormControl"
                  placeholder={
                    (this.t('activation_field_label_placeholder') as unknown as string) || (this.t('activation_field_label') as unknown as string)
                  }
                  value={f.label || ''}
                  oninput={(e: InputEvent) => {
                    f.label = (e.target as HTMLInputElement).value;
                  }}
                />
              </div>
              <div className="MpActField-type">
                <label className="MpActField-mini-label">{this.t('activation_field_type') || 'Tipo'}</label>
                <select
                  className="FormControl"
                  value={f.type || 'text'}
                  onchange={(e: Event) => {
                    f.type = (e.target as HTMLSelectElement).value;
                  }}
                >
                  <option value="text">{this.t('activation_field_text')}</option>
                  <option value="textarea">{this.t('activation_field_textarea')}</option>
                </select>
              </div>
              <button
                type="button"
                className="MpActField-remove"
                title={(this.t('activation_field_remove') as unknown as string) || 'Remover'}
                onclick={() => {
                  fields.splice(i, 1);
                  m.redraw();
                }}
              >
                <i className="fas fa-trash" />
              </button>
            </div>

            <div className="MpActField-toggles">
              <label className="MpActChip">
                <input
                  type="checkbox"
                  checked={!!f.required}
                  onchange={(e: Event) => {
                    f.required = (e.target as HTMLInputElement).checked;
                    m.redraw();
                  }}
                />
                <span className="MpActChip-icon MpActChip-icon--required">
                  <i className="fas fa-asterisk" />
                </span>
                <span className="MpActChip-text">
                  <strong>{this.t('activation_field_required')}</strong>
                  <small>{this.t('activation_field_required_hint') || 'Admin precisa preencher antes de ativar'}</small>
                </span>
              </label>

              <label className="MpActChip">
                <input
                  type="checkbox"
                  checked={!!f.prompt_at_checkout}
                  onchange={(e: Event) => {
                    f.prompt_at_checkout = (e.target as HTMLInputElement).checked;
                    m.redraw();
                  }}
                />
                <span className="MpActChip-icon MpActChip-icon--checkout">
                  <i className="fas fa-shopping-cart" />
                </span>
                <span className="MpActChip-text">
                  <strong>{this.t('activation_field_prompt_checkout') || 'Pedir no checkout'}</strong>
                  <small>{this.t('activation_field_prompt_checkout_hint') || 'Cliente preenche durante a compra (você usa pra ativar)'}</small>
                </span>
              </label>
            </div>

            <div className="MpActField-manual">
              <div className="MpActField-manual-label">
                <i className="fas fa-book-open" />
                <span>
                  <strong>{this.t('activation_field_manual_title') || 'Manual visual (opcional)'}</strong>
                  <small>{this.t('activation_field_manual_hint') || 'Anexe PNG/JPG/GIF para instruir o cliente sobre este campo'}</small>
                </span>
              </div>
              {f.instruction_image_url ? (
                <div className="MpActField-manual-preview">
                  <a href={f.instruction_image_url} target="_blank" rel="noopener">
                    <img src={f.instruction_image_url} alt={f.label} />
                  </a>
                  <label className="MpActField-manual-replace">
                    {this.actImageUploadingFieldIdx === i ? (
                      <>
                        <i className="fas fa-circle-notch fa-spin" /> {this.t('activation_uploading')}
                      </>
                    ) : (
                      <>
                        <i className="fas fa-sync-alt" /> {this.t('activation_replace_image') || 'Trocar manual'}
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/gif,image/jpeg,image/webp"
                      disabled={this.actImageUploadingFieldIdx !== null}
                      onchange={(e: Event) => {
                        const file = (e.target as HTMLInputElement).files?.[0];
                        if (file) this.uploadActivationFieldImage(i, file);
                      }}
                    />
                  </label>
                </div>
              ) : (
                <label className={`MpActField-manual-dropzone ${this.actImageUploadingFieldIdx === i ? 'is-uploading' : ''}`}>
                  {this.actImageUploadingFieldIdx === i ? (
                    <>
                      <i className="fas fa-circle-notch fa-spin" /> <span>{this.t('activation_uploading')}</span>
                    </>
                  ) : (
                    <>
                      <i className="fas fa-cloud-upload-alt" />
                      <span>{this.t('activation_field_manual_upload') || 'Anexar manual'}</span>
                      {/* eslint-disable-next-line i18n/no-hardcoded-text -- lista de formatos de arquivo (nomes universais) */}
                      <small>PNG · JPG · GIF · WEBP</small>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/gif,image/jpeg,image/webp"
                    disabled={this.actImageUploadingFieldIdx !== null}
                    onchange={(e: Event) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (file) this.uploadActivationFieldImage(i, file);
                    }}
                  />
                </label>
              )}
            </div>
          </div>
        ))}

        <div className="MpActFieldsEditor-actions">
          <button
            type="button"
            className="Button Button--text"
            onclick={() => {
              fields.push({ label: '', type: 'text', required: false, prompt_at_checkout: false });
              m.redraw();
            }}
          >
            <i className="fas fa-plus" /> {this.t('activation_add_field')}
          </button>
          <Button className="Button Button--primary" loading={this.actFieldsSaving} onclick={() => this.saveActivationFieldsNow()}>
            <i className="fas fa-check" /> {this.t('activation_save_fields')}
          </Button>
        </div>
      </div>
    );
  }

  renderDelivery() {
    const isService = this.form.type === 'service';
    return (
      <div className="MarketplaceProductModal-panel">
        <h4>{isService ? this.t('section_service_title') : this.t('section_digital_title')}</h4>
        <p className="helpText">{isService ? this.t('section_service_hint') : this.t('section_digital_hint')}</p>

        {!isService && this.digitalFile ? (
          <div className="MarketplaceDropzone-file">
            <div className="MarketplaceDropzone-file-icon">
              <i className="fas fa-file-archive" />
            </div>
            <div className="MarketplaceDropzone-file-info">
              <div className="name">{this.digitalFile.name}</div>
              <div className="size">
                {this.formatSize(this.digitalFile.size)} · {this.t('ready_to_upload')}
              </div>
            </div>
            <button type="button" className="remove" onclick={() => (this.digitalFile = null)}>
              <i className="fas fa-times" />
            </button>
          </div>
        ) : !isService && this.form.file_path ? (
          <div className="MarketplaceDropzone-file">
            <div className="MarketplaceDropzone-file-icon">
              <i className="fas fa-file-alt" />
            </div>
            <div className="MarketplaceDropzone-file-info">
              <div className="name">{this.form.original_filename || this.form.file_path}</div>
              <div className="size">{this.t('current_file')}</div>
            </div>
            <button
              type="button"
              className="remove"
              title={this.t('remove_file') as unknown as string}
              disabled={this.deletingFile}
              onclick={() => this.removeCurrentFile()}
            >
              <i className={this.deletingFile ? 'fas fa-spinner fa-spin' : 'fas fa-trash'} />
            </button>
          </div>
        ) : null}

        {isService && (
          <>
            <div className="Form-group" style={{ marginTop: 14 }}>
              <label className="MarketplaceToggle">
                <input
                  type="checkbox"
                  checked={!!this.form.manual_activation}
                  onchange={(e: Event) => {
                    this.form.manual_activation = (e.target as HTMLInputElement).checked;
                    if (this.form.manual_activation && this.attrs.product?.id && !this.activationFieldsLoaded) {
                      this.loadActivationFields();
                    }
                  }}
                />
                <span className="MarketplaceToggle-track" />
                <span className="MarketplaceToggle-label">
                  {this.t('manual_activation')}
                  <small>{this.t('manual_activation_hint')}</small>
                </span>
              </label>
            </div>
            {!!this.form.manual_activation && this.renderActivationFieldsEditor()}
          </>
        )}

        {!isService && (
          <>
            <div
              className={`MarketplaceDropzone ${this.dragOver === 'digital' ? 'dragover' : ''}`}
              style={{ marginTop: 14 }}
              ondragover={(e: DragEvent) => {
                e.preventDefault();
                this.dragOver = 'digital';
              }}
              ondragleave={() => (this.dragOver = null)}
              ondrop={(e: DragEvent) => {
                e.preventDefault();
                this.dragOver = null;
                const f = e.dataTransfer?.files?.[0];
                if (f) this.digitalFile = f;
              }}
            >
              <input type="file" onchange={(e: Event) => (this.digitalFile = (e.target as HTMLInputElement).files?.[0] ?? null)} />
              <i className="fas fa-file-upload MarketplaceDropzone-icon" />
              <div className="MarketplaceDropzone-title">
                {this.t('drop_or_click')} <strong>{this.t('choose_file')}</strong>
              </div>
              <div className="MarketplaceDropzone-hint">{this.t('digital_hint')}</div>
            </div>

            <div className="Form-group" style={{ marginTop: 18 }}>
              <label>{this.t('download_limit')}</label>
              <input
                className="FormControl"
                type="number"
                min="0"
                style={{ maxWidth: 180 }}
                value={this.downloadLimit}
                oninput={(e: InputEvent) => (this.downloadLimit = Number((e.target as HTMLInputElement).value))}
              />
              <small className="helpText">{this.t('download_limit_hint')}</small>
            </div>

            <div className="Form-group" style={{ marginTop: 18 }}>
              <label className="MarketplaceToggle">
                <input
                  type="checkbox"
                  checked={!!this.form.package_name || this.composerEnabled}
                  onchange={(e: Event) => {
                    const checked = (e.target as HTMLInputElement).checked;
                    this.composerEnabled = checked;
                    if (!checked) {
                      this.form.package_name = '';
                      this.form.is_saas = false;
                    }
                  }}
                />
                <span className="MarketplaceToggle-track" />
                <span className="MarketplaceToggle-label">
                  {this.t('is_composer_package') || 'Distribuir como pacote Composer'}
                  <small>{this.t('is_composer_package_hint') || 'Habilite para clientes instalarem via `composer require`.'}</small>
                </span>
              </label>
            </div>

            {(!!this.form.package_name || this.composerEnabled) && (
              <div className="MarketplaceAdmin-subPanel" style={{ marginTop: 6 }}>
                <div className="Form-group">
                  <label>{this.t('package_composer') || 'Pacote Composer'}</label>
                  <div className="MarketplaceComposerField">
                    <input
                      className="FormControl"
                      placeholder={(this.t('package_vendor_placeholder') as unknown as string) || 'vendor'}
                      value={this.splitPackage().vendor}
                      oninput={(e: InputEvent) => this.setPackageVendor((e.target as HTMLInputElement).value)}
                    />
                    <span className="MarketplaceComposerField-sep">/</span>
                    <input
                      className="FormControl"
                      placeholder={(this.t('package_name_placeholder') as unknown as string) || 'nome-do-pacote'}
                      value={this.splitPackage().name}
                      oninput={(e: InputEvent) => this.setPackageName((e.target as HTMLInputElement).value)}
                    />
                  </div>
                  <small className="helpText">
                    {this.t('package_name_hint')}
                    {this.form.package_name && (
                      <>
                        {' '}
                        <strong>({this.form.package_name})</strong>
                      </>
                    )}
                  </small>
                </div>

                <div className="Form-group">
                  <label className="MarketplaceToggle">
                    <input
                      type="checkbox"
                      checked={this.form.is_saas}
                      onchange={(e: Event) => (this.form.is_saas = (e.target as HTMLInputElement).checked)}
                    />
                    <span className="MarketplaceToggle-track" />
                    <span className="MarketplaceToggle-label">
                      {this.t('is_saas')}
                      <small>{this.t('is_saas_hint')}</small>
                    </span>
                  </label>
                </div>

                <div className="Form-group">
                  <label className="MarketplaceToggle">
                    <input
                      type="checkbox"
                      checked={this.form.package_encrypt}
                      onchange={(e: Event) => (this.form.package_encrypt = (e.target as HTMLInputElement).checked)}
                    />
                    <span className="MarketplaceToggle-track" />
                    <span className="MarketplaceToggle-label">
                      {this.t('package_encrypt') || 'Criptografar o código do pacote'}
                      <small>{this.t('package_encrypt_hint') || 'Ofusca o PHP entregue ao comprador. Desligue para entregar o código-fonte legível.'}</small>
                    </span>
                  </label>
                </div>

                {this.renderGithubPanel()}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  renderGithubPanel() {
    if (!this.githubReposLoaded && !this.githubReposLoading) this.loadGithubRepos();
    const hasRepos = this.githubRepos.length > 0;

    return (
      <div className="Form-group MarketplaceGithubPanel" style={{ marginTop: 12 }}>
        <label>{this.t('github_repo_label')}</label>
        {hasRepos ? (
          <select
            className="FormControl"
            value={this.form.github_repo || ''}
            onchange={(e: Event) => (this.form.github_repo = (e.target as HTMLSelectElement).value)}
          >
            {[
              <option key="__static" value="">
                {this.t('github_repo_choose') || '- selecione -'}
              </option>,
              // Repo já vinculado ausente da lista carregada (paginação, token
              // expirado, rename): injeta como opção para o select exibir a
              // seleção salva em vez de cair no placeholder.
              ...(this.form.github_repo && !this.githubRepos.includes(this.form.github_repo)
                ? [
                    <option key="__saved" value={this.form.github_repo}>
                      {this.form.github_repo}
                    </option>,
                  ]
                : []),
              ...this.githubRepos.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              )),
            ]}
          </select>
        ) : (
          <input
            className="FormControl"
            placeholder={(this.t('github_repo_placeholder') as unknown as string) || 'owner/repo'}
            value={this.form.github_repo || ''}
            oninput={(e: InputEvent) => (this.form.github_repo = (e.target as HTMLInputElement).value)}
          />
        )}
        <small className="helpText">{hasRepos ? this.t('github_repo_pick_hint') : this.t('github_repo_hint')}</small>

        {this.attrs.product?.id ? (
          <div style={{ marginTop: 10 }}>
            <Button
              className="Button"
              icon="fab fa-github"
              loading={this.importingGithub}
              disabled={!(this.form.github_repo || '').trim()}
              onclick={() => this.importGithubReleases()}
            >
              {this.t('github_import')}
            </Button>
            <small className="helpText">{this.t('github_import_hint')}</small>
          </div>
        ) : (
          <small className="helpText">{this.t('github_save_first')}</small>
        )}
      </div>
    );
  }

  async loadGithubRepos() {
    this.githubReposLoading = true;
    try {
      const r = await api('GET', '/marketplace/admin/github/repos');
      this.githubRepos = (r.data ?? []).map((x: any) => x.full_name).filter(Boolean);
    } catch {
      this.githubRepos = [];
    } finally {
      this.githubReposLoading = false;
      this.githubReposLoaded = true;
      m.redraw();
    }
  }

  async importGithubReleases() {
    if (!this.attrs.product?.id) return;
    const repo = (this.form.github_repo || '').trim();
    if (!repo) return;
    this.importingGithub = true;
    m.redraw();
    try {
      /* Persiste o repositório antes de sincronizar, para o backend ler
         o valor atual mesmo se o admin não tiver salvo o produto ainda. */
      await api('PATCH', `/marketplace/admin/products/${this.attrs.product.id}`, {
        github_repo: repo,
        github_permission: this.form.github_permission || 'pull',
      });
      await api('POST', `/marketplace/admin/products/${this.attrs.product.id}/github/import`, { force: false });
      app.alerts.show({ type: 'success' }, this.t('github_import_queued'));
    } catch (e: any) {
      const code = e?.response?.error;
      const key = code === 'not_composer' ? 'github_err_not_composer' : code === 'no_repo' ? 'github_err_no_repo' : 'github_import_failed';
      app.alerts.show({ type: 'error' }, this.t(key));
    } finally {
      this.importingGithub = false;
      m.redraw();
    }
  }

  renderCourseTab() {
    return (
      <div className="MarketplaceProductModal-panel">
        <h4>{this.t('section_course_title') || 'Curso'}</h4>
        <p className="helpText">
          {this.t('section_course_hint') || 'Vincule o conteúdo do curso. Ao comprar, o cliente recebe acesso ao curso (não a um download).'}
        </p>

        <div className="Form-group">
          <label>{this.t('course_link_label')}</label>
          <select
            className="FormControl"
            value={this.form.course_id ? String(this.form.course_id) : ''}
            onchange={(e: Event) => {
              const v = (e.target as HTMLSelectElement).value;
              this.form.course_id = v ? Number(v) : null;
            }}
          >
            {[
              <option key="__static" value="">
                {this.t('course_link_none')}
              </option>,
              ...this.courses.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.title}
                </option>
              )),
            ]}
          </select>
          <p className="helpText">{this.t('course_link_hint')}</p>
        </div>
      </div>
    );
  }

  renderBookTab() {
    const formats = ['ebook', 'pdf', 'epub', 'audiobook'];
    return (
      <div className="MarketplaceProductModal-panel">
        <h4>{this.t('type_book_title') || 'Livro'}</h4>
        <p className="helpText">{this.t('type_book_hint') || 'Livro digital entregue como download. Aparece na loja de livros.'}</p>

        <div className="Form-group">
          <label>{this.t('field_book_authors')}</label>
          <input
            className="FormControl"
            value={this.form.book_authors}
            oninput={(e: InputEvent) => (this.form.book_authors = (e.target as HTMLInputElement).value)}
          />
        </div>

        <div className="MarketplaceAdmin-row2">
          <div className="Form-group">
            <label>{this.t('field_book_format')}</label>
            <select
              className="FormControl"
              value={this.form.book_format}
              onchange={(e: Event) => (this.form.book_format = (e.target as HTMLSelectElement).value)}
            >
              {formats.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div className="Form-group">
            <label>{this.t('field_book_language')}</label>
            <input
              className="FormControl"
              value={this.form.book_language}
              oninput={(e: InputEvent) => (this.form.book_language = (e.target as HTMLInputElement).value)}
            />
          </div>
        </div>
      </div>
    );
  }

  renderPool() {
    return (
      <div className="MarketplaceProductModal-panel">
        <h4>{this.t('tab_pool') || 'Pool de arquivos únicos'}</h4>
        <p className="helpText">
          {this.t('unique_per_buyer_hint') || 'Cada compra consome 1 arquivo do pool. Ideal para ingressos digitais, códigos serial, chaves únicas.'}
        </p>

        <div className="Form-group">
          <label className="MarketplaceToggle">
            <input
              type="checkbox"
              checked={this.form.unique_per_buyer}
              onchange={(e: Event) => {
                this.form.unique_per_buyer = (e.target as HTMLInputElement).checked;
                if (this.form.unique_per_buyer && this.attrs.product?.id && !this.assetsPool) this.loadAssets();
              }}
            />
            <span className="MarketplaceToggle-track" />
            <span className="MarketplaceToggle-label">
              {this.t('unique_per_buyer') || '1 arquivo por comprador'}
              <small>{this.t('unique_per_buyer_hint') || 'Cada compra entrega um arquivo distinto do pool.'}</small>
            </span>
          </label>
        </div>

        {this.form.unique_per_buyer && this.renderAssetsPool()}
      </div>
    );
  }

  renderBilling() {
    const hasYearlyValue = this.form.price_yearly !== null && this.form.price_yearly !== undefined;
    const isRecurring = this.form.billing_cycle && this.form.billing_cycle !== 'one_time';

    return (
      <div className="MarketplaceProductModal-panel">
        <h4>{this.t('tab_billing') || 'Faturamento'}</h4>
        <p className="helpText">
          {this.t('section_billing_hint') ||
            'Como o cliente paga: compra única, mensal ou anual. Stripe Prices são criados automaticamente ao salvar.'}
        </p>

        <div className="Form-group">
          <label>{this.t('billing_cycle')}</label>
          <select
            className="FormControl"
            value={this.form.billing_cycle || 'one_time'}
            onchange={(e: Event) => (this.form.billing_cycle = (e.target as HTMLSelectElement).value as BillingCycle)}
          >
            <option value="one_time">{this.t('billing_one_time')}</option>
            <option value="monthly">{this.t('billing_monthly')}</option>
            <option value="yearly">{this.t('billing_yearly')}</option>
          </select>
          <small className="helpText">{this.t('billing_cycle_hint')}</small>
        </div>

        {isRecurring && (
          <div className="MarketplaceAdmin-stripeSync">
            {this.form.stripe_price_id ? (
              <div className="MarketplaceAdmin-stripeSync-current">
                <i className="fab fa-stripe-s" />
                <div>
                  <strong>{this.t('stripe_price_linked')}</strong>
                  <code>{this.form.stripe_price_id}</code>
                </div>
                <small className="helpText">{this.t('stripe_price_auto_hint')}</small>
              </div>
            ) : (
              <div className="MarketplaceAdmin-stripeSync-pending">
                <i className="fas fa-magic" />
                <div>
                  <strong>{this.t('stripe_price_will_create')}</strong>
                  <small className="helpText">{this.t('stripe_price_will_create_hint')}</small>
                </div>
              </div>
            )}
            <details className="MarketplaceAdmin-stripeSync-advanced">
              <summary>{this.t('stripe_price_advanced')}</summary>
              <div className="Form-group" style={{ marginTop: 8 }}>
                <label>{this.t('stripe_price_id')}</label>
                <input
                  className="FormControl"
                  placeholder="price_XXXXXXXXXXXXXX"
                  value={this.form.stripe_price_id || ''}
                  oninput={(e: InputEvent) => (this.form.stripe_price_id = (e.target as HTMLInputElement).value)}
                />
                <small className="helpText">{this.t('stripe_price_id_hint')}</small>
              </div>
            </details>
          </div>
        )}

        {isRecurring && (
          <div className="Form-group" style={{ marginTop: 14 }}>
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={hasYearlyValue}
                onchange={(e: Event) => {
                  const checked = (e.target as HTMLInputElement).checked;
                  if (checked) {
                    this.form.price_yearly = this.form.price_yearly || Number(this.form.price || 0) * 10;
                  } else {
                    this.form.price_yearly = null;
                    this.form.stripe_price_id_yearly = '';
                  }
                }}
              />
              <span className="MarketplaceToggle-track" />
              <span className="MarketplaceToggle-label">
                {this.t('dual_billing') || 'Permitir cliente escolher mensal × anual'}
                <small>{this.t('dual_billing_hint') || 'Define dois preços. No checkout, o cliente escolhe entre mensal e anual.'}</small>
              </span>
            </label>
          </div>
        )}

        {isRecurring && hasYearlyValue && (
          <div className="MarketplaceAdmin-row2">
            <div className="Form-group">
              <label>{this.t('price_monthly') || 'Preço mensal'}</label>
              <input
                className="FormControl"
                type="number"
                step="0.01"
                min="0"
                value={this.form.price}
                oninput={(e: InputEvent) => (this.form.price = Number((e.target as HTMLInputElement).value))}
              />
              <small className="helpText">{this.t('price_monthly_hint') || 'Valor cobrado todo mês.'}</small>
            </div>
            <div className="Form-group">
              <label>{this.t('price_yearly') || 'Preço anual'}</label>
              <input
                className="FormControl"
                type="number"
                step="0.01"
                min="0"
                value={this.form.price_yearly}
                oninput={(e: InputEvent) => (this.form.price_yearly = Number((e.target as HTMLInputElement).value))}
              />
              <small className="helpText">{this.t('price_yearly_hint') || 'Valor cobrado uma vez por ano.'}</small>
            </div>
          </div>
        )}

        {isRecurring && hasYearlyValue && (
          <div className="MarketplaceAdmin-stripeSync">
            {this.form.stripe_price_id_yearly ? (
              <div className="MarketplaceAdmin-stripeSync-current">
                <i className="fab fa-stripe-s" />
                <div>
                  <strong>{this.t('stripe_price_yearly_linked') || 'Price anual criado no Stripe'}</strong>
                  <code>{this.form.stripe_price_id_yearly}</code>
                </div>
                <small className="helpText">
                  {this.t('stripe_price_yearly_auto_hint') || 'Atualiza automático se o preço anual mudar. Assinantes atuais mantêm o valor antigo.'}
                </small>
              </div>
            ) : (
              <div className="MarketplaceAdmin-stripeSync-pending">
                <i className="fas fa-magic" />
                <div>
                  <strong>{this.t('stripe_price_yearly_will_create') || 'Price anual será criado ao salvar'}</strong>
                  <small className="helpText">
                    {this.t('stripe_price_yearly_will_create_hint') ||
                      'Stripe Price recorrente com interval=year e o valor que você definiu acima - sem precisar abrir o dashboard.'}
                  </small>
                </div>
              </div>
            )}
            <details className="MarketplaceAdmin-stripeSync-advanced">
              <summary>{this.t('stripe_price_advanced')}</summary>
              <div className="Form-group" style={{ marginTop: 8 }}>
                <label>{this.t('stripe_price_id_yearly') || 'Stripe Price ID - anual'}</label>
                <input
                  className="FormControl"
                  placeholder="price_XXXXXXXXXXXXXX"
                  value={this.form.stripe_price_id_yearly || ''}
                  oninput={(e: InputEvent) => (this.form.stripe_price_id_yearly = (e.target as HTMLInputElement).value)}
                />
                <small className="helpText">
                  {this.t('stripe_price_id_yearly_hint_manual') ||
                    'Opcional - cole aqui um Price ID anual já existente no Stripe se quiser reaproveitar.'}
                </small>
              </div>
            </details>
          </div>
        )}
      </div>
    );
  }

  renderVersion() {
    const updatedAt = this.form.version_updated_at ? new Date(this.form.version_updated_at).toLocaleString() : null;

    if (!this.versionsLoaded && this.attrs.product?.id) this.loadVersions();

    return (
      <div className="MarketplaceProductModal-panel">
        <h4>{this.t('section_version_title')}</h4>
        <p className="helpText">{this.t('section_version_hint')}</p>

        <div className="MarketplaceAdmin-versionCurrent">
          <div className="label">{this.t('current_version')}</div>
          <div className="fields">
            <input
              className="FormControl"
              placeholder="1.0.0"
              value={this.form.version || ''}
              oninput={(e: InputEvent) => (this.form.version = (e.target as HTMLInputElement).value)}
            />
            <input
              className="FormControl"
              type="number"
              min="0"
              value={this.downloadLimit}
              placeholder={this.t('download_limit') as unknown as string}
              oninput={(e: InputEvent) => (this.downloadLimit = Number((e.target as HTMLInputElement).value))}
              title={this.t('download_limit_hint') as unknown as string}
              style={{ maxWidth: 140 }}
            />
          </div>
          {updatedAt && (
            <small className="helpText">
              {this.t('version_updated_at')}: {updatedAt}
            </small>
          )}
        </div>

        <div className="Form-group">
          <label>{this.t('changelog')}</label>
          <textarea
            className="FormControl"
            rows="6"
            placeholder={this.t('changelog_placeholder') as unknown as string}
            value={this.form.changelog || ''}
            oninput={(e: InputEvent) => (this.form.changelog = (e.target as HTMLTextAreaElement).value)}
          />
          <small className="helpText">{this.t('changelog_hint')}</small>
        </div>

        {this.attrs.product?.id && (
          <div className="MarketplaceAdmin-versionHistory">
            <h4>{this.t('version_history')}</h4>
            <p className="helpText">{this.t('version_history_hint')}</p>
            {this.versions.length === 0 ? (
              <div className="empty">
                <i className="fas fa-code-branch" />
                <p>{this.t('no_versions_yet')}</p>
              </div>
            ) : (
              <table className="MarketplaceAdmin-table MarketplaceAdmin-versionsTable">
                <thead>
                  <tr>
                    <th>{this.t('version')}</th>
                    <th>{this.t('released')}</th>
                    <th>{this.t('changelog')}</th>
                    <th>{this.t('file')}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {this.versions.map((v: any) => (
                    <tr key={v.id} className={v.is_current ? 'is-current' : ''}>
                      <td>
                        <code>{v.version}</code>
                        {v.is_current && (
                          <span className="MarketplaceBadge MarketplaceBadge--paid" style={{ marginLeft: 6 }}>
                            {this.t('current')}
                          </span>
                        )}
                      </td>
                      <td>
                        <small>{v.released_at ? new Date(v.released_at).toLocaleDateString() : '-'}</small>
                      </td>
                      <td>
                        {this.editingVersion === v.version ? (
                          <textarea
                            className="FormControl"
                            rows="2"
                            value={this.editingChangelog}
                            oninput={(e: InputEvent) => (this.editingChangelog = (e.target as HTMLTextAreaElement).value)}
                          />
                        ) : (
                          <small title={v.changelog || ''}>
                            {v.changelog ? (
                              v.changelog.length > 60 ? (
                                v.changelog.substring(0, 60) + '…'
                              ) : (
                                v.changelog
                              )
                            ) : (
                              <em style={{ color: 'var(--mp-muted)' }}>—</em>
                            )}
                          </small>
                        )}
                      </td>
                      <td>
                        {v.file_path ? (
                          <small style={{ color: 'var(--mp-muted)' }}>
                            <i className="fas fa-file-archive" /> {this.formatSize(v.file_size || 0)}
                          </small>
                        ) : (
                          <small style={{ color: 'var(--mp-warning)' }}>{this.t('no_file_for_version')}</small>
                        )}
                      </td>
                      <td>
                        {this.editingVersion === v.version ? (
                          <>
                            <button type="button" className="Button Button--text" onclick={() => this.saveVersionEdit(v)}>
                              <i className="fas fa-check" /> {this.t('save')}
                            </button>
                            <button
                              type="button"
                              className="Button Button--text"
                              onclick={() => {
                                this.editingVersion = null;
                              }}
                            >
                              <i className="fas fa-times" />
                            </button>
                          </>
                        ) : (
                          <>
                            {!v.is_current && v.file_path && (
                              <button
                                type="button"
                                className="Button Button--text"
                                title={this.t('make_current') as unknown as string}
                                onclick={() => this.makeCurrent(v)}
                              >
                                <i className="fas fa-star" />
                              </button>
                            )}
                            <button
                              type="button"
                              className="Button Button--text"
                              title={this.t('edit_changelog') as unknown as string}
                              onclick={() => this.startEditVersion(v)}
                            >
                              <i className="fas fa-pen" />
                            </button>
                            <button
                              type="button"
                              className="Button Button--text"
                              style={{ color: 'var(--mp-danger)' }}
                              title={this.t('delete_version') as unknown as string}
                              onclick={() => this.deleteVersion(v)}
                            >
                              <i className="fas fa-trash" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    );
  }

  async loadVersions() {
    if (!this.attrs.product?.id) return;
    this.versionsLoaded = true;
    try {
      const r = await api('GET', `/marketplace/admin/products/${this.attrs.product.id}/versions`);
      this.versions = r.data ?? [];
    } catch {
      this.versions = [];
    }
    m.redraw();
  }

  startEditVersion(v: VersionRow) {
    this.editingVersion = v.version;
    this.editingChangelog = v.changelog || '';
  }

  async saveVersionEdit(v: VersionRow) {
    const productId = this.attrs.product?.id;
    if (!productId) return;
    try {
      await api('PATCH', `/marketplace/admin/products/${productId}/versions/${encodeURIComponent(v.version)}`, {
        changelog: this.editingChangelog,
      });
      v.changelog = this.editingChangelog;
      this.editingVersion = null;
      app.alerts.show({ type: 'success' }, this.t('version_saved'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('version_save_error'));
    }
    m.redraw();
  }

  async makeCurrent(v: VersionRow) {
    const productId = this.attrs.product?.id;
    if (!productId) return;
    const ok = await confirmAsync({
      title: (this.t('confirm_make_current_title') as unknown as string) || 'Definir versão atual',
      message: this.t('confirm_make_current', { version: v.version }) as unknown as string,
      confirmLabel: (this.t('set_current_action') as unknown as string) || 'Definir',
    });
    if (!ok) return;
    try {
      await api('PATCH', `/marketplace/admin/products/${productId}/versions/${encodeURIComponent(v.version)}`, {
        make_current: true,
      });
      await this.loadVersions();
      // Reflete na UI do form
      this.form.version = v.version;
      this.form.changelog = v.changelog || '';
      app.alerts.show({ type: 'success' }, this.t('version_set_current'));
      this.attrs.onSaved?.();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('version_save_error'));
    }
    m.redraw();
  }

  async deleteVersion(v: VersionRow) {
    const productId = this.attrs.product?.id;
    if (!productId) return;
    const ok = await confirmAsync({
      title: (this.t('confirm_delete_version_title') as unknown as string) || 'Excluir versão',
      message: this.t('confirm_delete_version', { version: v.version }) as unknown as string,
      confirmLabel: (this.t('confirm_delete_action') as unknown as string) || 'Excluir',
      danger: true,
    });
    if (!ok) return;
    try {
      await api('DELETE', `/marketplace/admin/products/${productId}/versions/${encodeURIComponent(v.version)}`);
      await this.loadVersions();
      app.alerts.show({ type: 'success' }, this.t('version_deleted'));
      this.attrs.onSaved?.();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('version_delete_error'));
    }
    m.redraw();
  }

  renderFooter() {
    return (
      <div className="MarketplaceProductModal-footer" key="footer">
        <div className="meta">
          <i className="fas fa-info-circle" />
          {this.form.type === 'digital' || this.form.type === 'book' ? this.t('footer_digital') : this.t('footer_physical')}
        </div>
        <div className="actions">
          <Button className="Button" onclick={() => this.hide()}>
            {this.t('cancel') || 'Cancelar'}
          </Button>
          <Button className="Button Button--primary" loading={this.saving} onclick={() => this.save()}>
            <i className="fas fa-check" /> {this.t('save')}
          </Button>
        </div>
      </div>
    );
  }

  setImage(file: File) {
    this.imageFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.imagePreview = reader.result as string;
      m.redraw();
    };
    reader.readAsDataURL(file);
  }

  async removeCurrentFile() {
    if (this.deletingFile) return;
    if (!this.attrs.product?.id) return;
    const confirmRemove = await confirmAsync({
      title: (this.t('remove_file_title') as unknown as string) || 'Remover arquivo',
      message: this.t('remove_file_confirm') as unknown as string,
      confirmLabel: (this.t('remove_file_action') as unknown as string) || 'Remover',
      danger: true,
    });
    if (!confirmRemove) return;

    const keepHistory = await confirmAsync({
      title: (this.t('keep_version_history_title') as unknown as string) || 'Manter histórico?',
      message: this.t('keep_version_history') as unknown as string,
      confirmLabel: (this.t('keep_version_history_yes') as unknown as string) || 'Manter histórico',
      cancelLabel: (this.t('keep_version_history_no') as unknown as string) || 'Apagar tudo',
    });
    const url = `/marketplace/admin/products/${this.attrs.product.id}/file` + (keepHistory ? '' : '?all=1');

    this.deletingFile = true;
    try {
      await api('DELETE', url);
      this.form.file_path = null;
      this.form.original_filename = null;
      app.alerts.show({ type: 'success' }, this.t('file_removed'));
      this.attrs.onSaved?.();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('file_remove_error'));
    } finally {
      this.deletingFile = false;
      m.redraw();
    }
  }

  formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }

  async save() {
    if (this.saving) return;
    this.saving = true;
    try {
      let id = this.attrs.product?.id;
      // Livro é digital por baixo: manda type=digital + os metadados do livro.
      const isBook = this.form.type === 'book';
      const payload: Record<string, unknown> = {
        ...this.form,
        type: isBook ? 'digital' : this.form.type,
        download_limit: this.downloadLimit,
        sale_starts_at: localInputToIso(this.form.sale_starts_at),
        sale_ends_at: localInputToIso(this.form.sale_ends_at),
      };
      if (isBook) {
        payload.book = {
          authors: this.form.book_authors.trim(),
          format: this.form.book_format,
          language: this.form.book_language.trim(),
        };
      }
      if (id) {
        await api('PATCH', `/marketplace/admin/products/${id}`, payload);
      } else {
        const r = await api('POST', '/marketplace/admin/products', payload);
        id = r.data.id;
      }

      if (this.imageFile) {
        const fd = new FormData();
        fd.append('file', this.imageFile);
        const imgRes = await fetch(app.forum.attribute('apiUrl') + `/marketplace/admin/products/${id}/image`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-CSRF-Token': app.session.csrfToken },
          body: fd,
        });
        if (!imgRes.ok) throw new Error('image_upload_failed');
      }

      if ((this.form.type === 'digital' || this.form.type === 'book') && this.digitalFile) {
        const fd = new FormData();
        fd.append('file', this.digitalFile);
        fd.append('download_limit', String(this.downloadLimit));
        if (this.form.version) fd.append('version', String(this.form.version));
        if (this.form.changelog) fd.append('changelog', String(this.form.changelog));
        const fileRes = await fetch(app.forum.attribute('apiUrl') + `/marketplace/admin/products/${id}/file`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-CSRF-Token': app.session.csrfToken },
          body: fd,
        });
        if (!fileRes.ok) throw new Error('file_upload_failed');
      }

      app.alerts.show({ type: 'success' }, app.translator.trans('ramon-marketplace.admin.products.saved'));
      this.attrs.onSaved();
      this.hide();
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, e?.response?.error ?? 'error');
    } finally {
      this.saving = false;
      m.redraw();
    }
  }

  async loadAssets() {
    const productId = this.attrs.product?.id;
    if (!productId) return;
    this.assetsLoading = true;
    try {
      const r = await api('GET', `/marketplace/admin/products/${productId}/assets`);
      this.assetsPool = r.data as PoolState;
    } catch (e) {
      this.assetsPool = { available: 0, claimed: 0, total: 0, assets: [] };
    } finally {
      this.assetsLoading = false;
      m.redraw();
    }
  }

  async uploadAssets() {
    const productId = this.attrs.product?.id;
    if (!productId || this.poolFiles.length === 0 || this.poolUploading) return;
    this.poolUploading = true;
    try {
      const fd = new FormData();
      for (const f of this.poolFiles) fd.append('files[]', f);
      const res = await fetch(app.forum.attribute('apiUrl') + `/marketplace/admin/products/${productId}/assets`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': app.session.csrfToken },
        body: fd,
      });
      if (!res.ok) throw new Error('upload_failed');
      this.poolFiles = [];
      await this.loadAssets();
      app.alerts.show({ type: 'success' }, this.t('assets_uploaded') || 'Arquivos enviados');
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('assets_upload_error') || 'Falha no upload');
    } finally {
      this.poolUploading = false;
      m.redraw();
    }
  }

  async deleteAsset(assetId: number) {
    const productId = this.attrs.product?.id;
    if (!productId) return;
    if (!confirm((this.t('asset_delete_confirm') as unknown as string) || 'Remover este arquivo do pool?')) return;
    try {
      await api('DELETE', `/marketplace/admin/products/${productId}/assets/${assetId}`);
      await this.loadAssets();
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, e?.response?.error ?? 'error');
    }
  }

  renderAssetsPool() {
    const productId = this.attrs.product?.id;
    if (!productId) {
      return (
        <div className="MpAdmin-poolHint helpText" style={{ marginTop: 12 }}>
          <i className="fas fa-info-circle" /> {this.t('pool_save_first') || 'Salve o produto primeiro pra começar a subir arquivos do pool.'}
        </div>
      );
    }
    if (this.assetsPool === null && !this.assetsLoading) {
      this.loadAssets();
    }
    const pool = this.assetsPool;
    return (
      <div className="MpAdmin-pool" style={{ marginTop: 16 }}>
        <div className="MpAdmin-poolStats">
          <span>
            <strong>{pool?.available ?? '–'}</strong> {this.t('pool_available') || 'disponíveis'}
          </span>
          <span>
            <strong>{pool?.claimed ?? '–'}</strong> {this.t('pool_claimed') || 'entregues'}
          </span>
          <span>
            <strong>{pool?.total ?? '–'}</strong> {this.t('pool_total') || 'total'}
          </span>
        </div>

        <div className="MarketplaceDropzone" style={{ marginTop: 12 }}>
          <input
            type="file"
            multiple
            onchange={(e: Event) => {
              const fl = (e.target as HTMLInputElement).files;
              this.poolFiles = fl ? Array.from(fl) : [];
            }}
          />
          <i className="fas fa-layer-group MarketplaceDropzone-icon" />
          <div className="MarketplaceDropzone-title">{this.t('pool_drop_or_click') || 'Selecione 1 ou mais arquivos pro pool'}</div>
          <div className="MarketplaceDropzone-hint">
            {this.t('pool_dropzone_hint') || 'Cada arquivo será entregue uma única vez. Ex: 100 PDFs, cada um com QR único.'}
          </div>
        </div>

        {this.poolFiles.length > 0 && (
          <div className="MpAdmin-poolPending" style={{ marginTop: 8 }}>
            <span>
              {this.poolFiles.length} {this.t('files_selected') || 'arquivo(s) selecionado(s)'}
            </span>
            <Button className="Button Button--primary" loading={this.poolUploading} onclick={() => this.uploadAssets()}>
              <i className="fas fa-upload" /> {this.t('upload_pool') || 'Enviar pro pool'}
            </Button>
          </div>
        )}

        {this.assetsLoading ? (
          <div className="MpAdmin-poolLoading helpText" style={{ marginTop: 10 }}>
            <i className="fas fa-circle-notch fa-spin" /> {this.t('loading') || 'Carregando…'}
          </div>
        ) : pool && pool.assets.length > 0 ? (
          <table className="MpAdmin-poolTable" style={{ marginTop: 10, width: '100%' }}>
            <thead>
              <tr>
                <th>{this.t('filename') || 'Arquivo'}</th>
                <th>{this.t('size') || 'Tamanho'}</th>
                <th>{this.t('status') || 'Status'}</th>
                <th>{this.t('claimed_at') || 'Entregue em'}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {pool.assets.map((a) => (
                <tr key={a.id}>
                  <td>{a.filename}</td>
                  <td>{this.formatSize(a.file_size)}</td>
                  <td>
                    {a.claimed ? (
                      <span className="MpAdmin-pill MpAdmin-pill--claimed">
                        {this.t('claimed') || 'Entregue'}
                        {a.order_id ? ` #${a.order_id}` : ''}
                      </span>
                    ) : (
                      <span className="MpAdmin-pill MpAdmin-pill--available">{this.t('available') || 'Disponível'}</span>
                    )}
                  </td>
                  <td>{a.claimed_at ? new Date(a.claimed_at).toLocaleString() : '-'}</td>
                  <td>
                    {!a.claimed && (
                      <button
                        type="button"
                        className="Button Button--icon Button--danger"
                        title={this.t('asset_delete') as unknown as string}
                        onclick={() => this.deleteAsset(a.id)}
                      >
                        <i className="fas fa-trash" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="helpText" style={{ marginTop: 10 }}>
            {this.t('pool_empty') || 'Pool vazio - envie arquivos acima.'}
          </p>
        )}
      </div>
    );
  }
}
