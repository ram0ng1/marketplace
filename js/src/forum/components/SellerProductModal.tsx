import app from 'flarum/forum/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';

declare const m: any;

export type SellerProduct = {
  id: number;
  name: string;
  slug: string;
  type?: string;
  category_id?: number;
  price: number;
  shipping_cost?: number;
  stock?: number;
  description: string | null;
  image: string | null;
  package_name?: string | null;
  github_repo?: string | null;
  screenshots?: string[];
  active: boolean;
  has_file: boolean;
  original_filename: string | null;
  file_size: number | null;
  book_id?: number | null;
  book?: { authors: string | null; format: string | null; language: string | null } | null;
  discussion_id?: number | null;
  bumped_at?: string | null;
  next_bump_at?: string | null;
  can_bump?: boolean;
};

/** Tipo na UI; 'book' é açúcar para um produto digital ligado a um livro. */
type SellerType = 'physical' | 'digital' | 'service' | 'book';

interface Attrs extends IInternalModalAttrs {
  product: SellerProduct | null;
  onSaved: () => void;
}

type TabKey = 'basic' | 'media' | 'delivery';

/**
 * Editor de produto do vendedor com a mesma linguagem visual do form do admin
 * (abas Básico/Mídia/Entrega, dropzone, toggle e preview), porém restrito ao
 * que o vendedor controla: nome, preço, descrição, imagem (URL), ativo e o
 * arquivo digital. O tipo/visibilidade/loja são server-controlled.
 */
export default class SellerProductModal extends Modal<Attrs> {
  form = {
    name: '',
    type: 'digital' as SellerType,
    category_id: 0,
    price: 0,
    shipping_cost: 0,
    stock: 0,
    description: '',
    image: '',
    package_name: '',
    github_repo: '',
    active: true,
    book_authors: '',
    book_format: 'ebook',
    book_language: '',
  };
  categories: Array<{ id: number; name: string }> = [];
  importingGithub = false;
  githubStatus: { configured: boolean; connected: boolean; login: string } | null = null;
  githubRepos: Array<{ full_name: string; private: boolean }> = [];
  ghStatusLoaded = false;
  ghReposLoaded = false;
  connectingGithub = false;
  screenshots: string[] = [];
  uploadingShot = false;
  composerOn = false;
  digitalFile: File | null = null;
  imageFile: File | null = null;
  imagePreview: string | null = null;
  uploadingFile = false;
  uploadProgress = 0;
  removingFile = false;
  fileRemoved = false;
  saving = false;
  activeTab: TabKey = 'basic';
  dragOver: 'image' | 'digital' | null = null;

  oninit(vnode: Mithril.Vnode<Attrs, this>) {
    super.oninit(vnode);
    const p = this.attrs.product;
    if (p) {
      // Produto com book_id é, na UI, do tipo "Livro" (digital por baixo).
      const isBook = !!p.book_id;
      this.form = {
        name: p.name || '',
        type: (isBook ? 'book' : ['physical', 'digital', 'service'].includes(p.type || '') ? p.type : 'digital') as SellerType,
        category_id: p.category_id || 0,
        price: p.price || 0,
        shipping_cost: p.shipping_cost || 0,
        stock: p.stock || 0,
        description: p.description || '',
        image: p.image || '',
        package_name: p.package_name || '',
        github_repo: p.github_repo || '',
        active: !!p.active,
        book_authors: p.book?.authors || '',
        book_format: p.book?.format || 'ebook',
        book_language: p.book?.language || '',
      };
      this.composerOn = !!p.package_name;
      this.screenshots = Array.isArray(p.screenshots) ? p.screenshots : [];
    }
    this.loadCategories();
  }

  /** Composer só aparece quando a feature está habilitada (espelha o gate da API). */
  isComposerEnabled(): boolean {
    return !!app.forum.attribute('marketplace_composer_enabled');
  }

  async loadCategories() {
    try {
      const r = await api('GET', '/marketplace/categories');
      this.categories = (r.data ?? []).map((c: any) => ({ id: Number(c.id), name: String(c.name ?? c.title ?? '') }));
      if (!this.form.category_id && this.categories.length) this.form.category_id = this.categories[0].id;
      m.redraw();
    } catch {
      this.categories = [];
    }
  }

  className() {
    return 'Modal--large MpSellerModal';
  }

  title() {
    return this.t(this.attrs.product ? 'edit_product' : 'new_product');
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.my_products.' + k, vars);
  }

  content() {
    return (
      <div className="MpSellerModal-content">
        {this.renderTabs()}
        <div className="MpSellerModal-panel">{this.renderPanel()}</div>
        {this.renderFooter()}
      </div>
    );
  }

  renderTabs() {
    const tabs: Array<{ k: TabKey; icon: string; label: string }> = [
      { k: 'basic', icon: 'fa-info-circle', label: this.t('tab_basic') as unknown as string },
      { k: 'media', icon: 'fa-image', label: this.t('tab_media') as unknown as string },
    ];
    // Entrega (arquivo digital) existe para produto digital e para livro
    // (que é digital por baixo).
    if (this.form.type === 'digital' || this.form.type === 'book') {
      tabs.push({ k: 'delivery', icon: 'fa-cloud-download-alt', label: this.t('tab_delivery') as unknown as string });
    }
    if (!tabs.find((t) => t.k === this.activeTab)) this.activeTab = 'basic';
    return (
      <div className="MpSellerModal-tabs">
        {tabs.map((tab) => (
          <button key={tab.k} type="button" className={this.activeTab === tab.k ? 'active' : ''} onclick={() => (this.activeTab = tab.k)}>
            <i className={`fas ${tab.icon}`} />
            {tab.label}
          </button>
        ))}
      </div>
    );
  }

  renderPanel() {
    if (this.activeTab === 'media') return this.renderMedia();
    if (this.activeTab === 'delivery') return this.renderDelivery();
    return this.renderBasic();
  }

  renderBasic() {
    return (
      <div>
        {this.renderTypeChooser()}

        <div className="MpSellerModal-field">
          <label>{this.t('field_name')}</label>
          <input
            className="FormControl"
            value={this.form.name}
            oninput={(e: InputEvent) => (this.form.name = (e.target as HTMLInputElement).value)}
          />
        </div>

        {this.categories.length > 0 && (
          <div className="MpSellerModal-field">
            <label>{this.t('field_category')}</label>
            <select
              className="FormControl"
              value={String(this.form.category_id)}
              onchange={(e: Event) => (this.form.category_id = Number((e.target as HTMLSelectElement).value))}
            >
              {this.categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="MpSellerModal-field">
          <label>{this.t('field_price')}</label>
          <input
            className="FormControl"
            type="number"
            min="0"
            step="0.01"
            value={this.form.price}
            oninput={(e: InputEvent) => (this.form.price = Number((e.target as HTMLInputElement).value))}
          />
        </div>

        {this.form.type === 'physical' && (
          <div className="MpSellerModal-row2">
            <div className="MpSellerModal-field">
              <label>{this.t('field_shipping')}</label>
              <input
                className="FormControl"
                type="number"
                min="0"
                step="0.01"
                value={this.form.shipping_cost}
                oninput={(e: InputEvent) => (this.form.shipping_cost = Number((e.target as HTMLInputElement).value))}
              />
            </div>
            <div className="MpSellerModal-field">
              <label>{this.t('field_stock')}</label>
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

        {this.form.type === 'book' && this.renderBookFields()}

        <div className="MpSellerModal-field">
          <label>{this.t('field_description')}</label>
          <textarea
            className="FormControl"
            rows={4}
            value={this.form.description}
            oninput={(e: InputEvent) => (this.form.description = (e.target as HTMLTextAreaElement).value)}
          />
        </div>

        <label className="MpSellerModal-toggle">
          <input type="checkbox" checked={this.form.active} onchange={(e: Event) => (this.form.active = (e.target as HTMLInputElement).checked)} />
          <span className="MpSellerModal-toggle-track" />
          <span className="MpSellerModal-toggle-label">
            {this.t('field_active')}
            <small>{this.t('field_active_hint')}</small>
          </span>
        </label>
      </div>
    );
  }

  renderBookFields() {
    const formats = ['ebook', 'pdf', 'epub', 'audiobook'];
    return (
      <div className="MpSellerModal-book">
        <div className="MpSellerModal-field">
          <label>{this.t('field_book_authors')}</label>
          <input
            className="FormControl"
            value={this.form.book_authors}
            oninput={(e: InputEvent) => (this.form.book_authors = (e.target as HTMLInputElement).value)}
          />
        </div>
        <div className="MpSellerModal-row2">
          <div className="MpSellerModal-field">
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
          <div className="MpSellerModal-field">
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

  renderTypeChooser() {
    const opts: Array<{ t: SellerType; icon: string }> = [
      { t: 'physical', icon: 'fa-box' },
      { t: 'digital', icon: 'fa-cloud-download-alt' },
      { t: 'service', icon: 'fa-concierge-bell' },
      { t: 'book', icon: 'fa-book' },
    ];
    return (
      <div className="MpSellerModal-typeChooser">
        {opts.map((o) => (
          <label key={o.t} className={`MpSellerModal-typeOpt ${this.form.type === o.t ? 'active' : ''}`}>
            <input type="radio" name="mp-seller-type" checked={this.form.type === o.t} onchange={() => this.setType(o.t)} />
            <i className={`fas ${o.icon}`} />
            <span className="MpSellerModal-typeOpt-text">
              <strong>{this.t('type_' + o.t)}</strong>
              <small>{this.t('type_' + o.t + '_hint')}</small>
            </span>
          </label>
        ))}
      </div>
    );
  }

  setType(t: SellerType) {
    this.form.type = t;
    if (t !== 'physical') {
      this.form.shipping_cost = 0;
      this.form.stock = 0;
    }
    // Composer/GitHub só fazem sentido em digital "puro"; livro não usa.
    if (t !== 'digital') {
      this.composerOn = false;
      this.form.package_name = '';
      this.form.github_repo = '';
    }
    // Entrega existe para digital e livro; nos outros tipos volta pra Básico.
    if (t !== 'digital' && t !== 'book' && this.activeTab === 'delivery') {
      this.activeTab = 'basic';
    }
  }

  renderMedia() {
    const current = this.attrs.product;
    const preview = this.imagePreview || (current?.image ? `/assets/marketplace/${current.image}` : null);
    return (
      <div>
        <p className="MpSellerModal-hint">
          <i className="fas fa-info-circle" /> {this.t('image_hint_upload')}
        </p>

        {preview && (
          <div className="MpSellerModal-imagePreview">
            <img src={preview} alt="" loading="lazy" onerror={(e: Event) => ((e.target as HTMLImageElement).style.display = 'none')} />
            {this.imageFile && (
              <button
                type="button"
                className="MpSellerModal-fileChip-remove"
                onclick={() => {
                  this.imageFile = null;
                  this.imagePreview = null;
                }}
              >
                <i className="fas fa-times" />
              </button>
            )}
          </div>
        )}

        <label
          className={`MpSellerModal-dropzone ${this.dragOver === 'image' ? 'dragover' : ''}`}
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
            accept="image/png,image/jpeg,image/gif,image/webp"
            onchange={(e: Event) => {
              const f = (e.target as HTMLInputElement).files?.[0];
              if (f) this.setImage(f);
            }}
          />
          <i className="fas fa-image" />
          <strong>{this.t('choose_image')}</strong>
          <small>{this.t('image_formats')}</small>
        </label>

        {this.renderScreenshots()}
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

  renderScreenshots() {
    const id = this.attrs.product?.id;
    return (
      <div className="MpSellerModal-shots">
        <label className="MpSellerModal-shots-label">{this.t('screenshots_title')}</label>
        {!id ? (
          <p className="MpSellerModal-hint">{this.t('screenshots_save_first')}</p>
        ) : (
          <>
            <p className="MpSellerModal-hint">{this.t('screenshots_hint')}</p>
            <div className="MpSellerModal-shots-grid">
              {this.screenshots.map((s) => (
                <div className="MpSellerModal-shot" key={s}>
                  <img src={`/assets/marketplace/${s}`} alt="" loading="lazy" />
                  <button
                    type="button"
                    className="MpSellerModal-shot-remove"
                    title={this.t('remove_screenshot') as unknown as string}
                    onclick={() => this.removeScreenshot(s)}
                  >
                    <i className="fas fa-times" />
                  </button>
                </div>
              ))}
              {this.screenshots.length < 12 && (
                <label className={`MpSellerModal-shot-add ${this.uploadingShot ? 'is-uploading' : ''}`}>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp"
                    multiple
                    style={{ display: 'none' }}
                    onchange={(e: Event) => {
                      const fs = (e.target as HTMLInputElement).files;
                      if (fs && fs.length) this.addScreenshots(fs);
                    }}
                  />
                  <i className={this.uploadingShot ? 'fas fa-circle-notch fa-spin' : 'fas fa-plus'} />
                  <span>{this.t('add_screenshot')}</span>
                </label>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  async addScreenshots(files: FileList) {
    const id = this.attrs.product?.id;
    if (!id) return;
    const slots = Math.max(0, 12 - this.screenshots.length);
    const list = Array.from(files).slice(0, slots);
    this.uploadingShot = true;
    m.redraw();
    for (const file of list) {
      const fd = new FormData();
      fd.append('file', file);
      try {
        const res = await fetch(app.forum.attribute('apiUrl') + `/marketplace/my/products/${id}/screenshots`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-CSRF-Token': app.session.csrfToken },
          body: fd,
        });
        if (!res.ok) throw new Error('upload_failed');
        const r = await res.json();
        if (Array.isArray(r?.data?.screenshots)) this.screenshots = r.data.screenshots;
      } catch {
        app.alerts.show({ type: 'error' }, this.t('screenshot_upload_failed'));
      }
    }
    this.uploadingShot = false;
    m.redraw();
  }

  async removeScreenshot(filename: string) {
    const id = this.attrs.product?.id;
    if (!id) return;
    try {
      const r = await api('DELETE', `/marketplace/my/products/${id}/screenshots`, { filename });
      this.screenshots = Array.isArray(r?.data?.screenshots) ? r.data.screenshots : this.screenshots.filter((s) => s !== filename);
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('screenshot_upload_failed'));
    }
  }

  renderDelivery() {
    const current = this.attrs.product;
    return (
      <div>
        <p className="MpSellerModal-hint">
          <i className="fas fa-info-circle" /> {this.t('delivery_hint')}
        </p>

        {this.digitalFile ? (
          <div className="MpSellerModal-fileChip">
            <i className="fas fa-file-archive" />
            <div className="MpSellerModal-fileChip-info">
              <strong>{this.digitalFile.name}</strong>
              <small>{this.formatSize(this.digitalFile.size)}</small>
            </div>
            <button type="button" className="MpSellerModal-fileChip-remove" onclick={() => (this.digitalFile = null)}>
              <i className="fas fa-times" />
            </button>
          </div>
        ) : current?.has_file && !this.fileRemoved ? (
          <div className="MpSellerModal-fileChip">
            <i className="fas fa-file-alt" />
            <div className="MpSellerModal-fileChip-info">
              <strong>{current.original_filename || this.t('current_file')}</strong>
              <small>{this.t('replace_hint')}</small>
            </div>
            <button
              type="button"
              className="MpSellerModal-fileChip-remove"
              title={this.t('remove_file') as unknown as string}
              disabled={this.removingFile}
              onclick={() => this.deleteFile(current.id)}
            >
              <i className={this.removingFile ? 'fas fa-spinner fa-spin' : 'fas fa-trash'} />
            </button>
          </div>
        ) : null}

        <label
          className={`MpSellerModal-dropzone ${this.dragOver === 'digital' ? 'dragover' : ''}`}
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
          <i className="fas fa-file-upload" />
          <strong>{this.t('choose_file')}</strong>
          <small>{this.t('file_hint')}</small>
        </label>

        {this.isComposerEnabled() && this.renderComposer()}

        {this.uploadingFile && (
          <div className="MpSellerModal-progress">
            <span style={{ width: this.uploadProgress + '%' }} />
            <small>{this.uploadProgress}%</small>
          </div>
        )}
      </div>
    );
  }

  renderComposer() {
    const oauthConfigured = !!app.forum.attribute('marketplace_github_oauth_configured');
    return (
      <div className="MpSellerModal-composer">
        <label className="MpSellerModal-toggle">
          <input
            type="checkbox"
            checked={this.composerOn}
            onchange={(e: Event) => {
              this.composerOn = (e.target as HTMLInputElement).checked;
              if (!this.composerOn) {
                this.form.package_name = '';
                this.form.github_repo = '';
              }
            }}
          />
          <span className="MpSellerModal-toggle-track" />
          <span className="MpSellerModal-toggle-label">
            {this.t('composer_toggle')}
            <small>{this.t('composer_hint')}</small>
          </span>
        </label>

        {this.composerOn && (
          <div className="MpSellerModal-composerFields">
            <div className="MpSellerModal-field">
              <label>{this.t('package_name')}</label>
              <input
                className="FormControl"
                placeholder="vendor/pacote"
                value={this.form.package_name}
                oninput={(e: InputEvent) =>
                  (this.form.package_name = (e.target as HTMLInputElement).value.toLowerCase().replace(/[^a-z0-9._\-/]/g, ''))
                }
              />
              <small className="MpSellerModal-hint">{this.t('package_name_hint')}</small>
            </div>

            {oauthConfigured && this.renderGithubSection()}
          </div>
        )}
      </div>
    );
  }

  async importGithub(id: number) {
    this.importingGithub = true;
    m.redraw();
    try {
      // Persiste o repo antes de sincronizar — o backend lê o valor salvo.
      await api('PATCH', `/marketplace/my/products/${id}`, {
        type: 'digital',
        package_name: this.form.package_name,
        github_repo: this.form.github_repo,
      });
      // Import inline em lotes (teto de releases e de tempo por chamada):
      // repete a partir do `cursor` enquanto o backend sinalizar `truncated`.
      let imported = 0;
      let after: string | null = null;
      for (let i = 0; i < 50; i++) {
        const r = await api('POST', `/marketplace/my/products/${id}/github/import`, { force: false, after });
        imported += r?.data?.imported ?? 0;
        if (!r?.data?.truncated) break;
        after = r.data.cursor ?? null;
      }
      app.alerts.show({ type: 'success' }, this.t('github_imported', { n: imported }));
    } catch (e: any) {
      const code = e?.response?.error || 'github_import_failed';
      app.alerts.show({ type: 'error' }, this.t(code, { fallback: this.t('github_import_failed') }));
    } finally {
      this.importingGithub = false;
      m.redraw();
    }
  }

  renderGithubSection() {
    if (!this.ghStatusLoaded) {
      this.loadGithubStatus();
      return (
        <div className="MpSellerModal-hint">
          <i className="fas fa-circle-notch fa-spin" /> {this.t('loading')}
        </div>
      );
    }
    const st = this.githubStatus;
    const id = this.attrs.product?.id;

    if (!st?.connected) {
      return (
        <div className="MpSellerModal-github">
          <p className="MpSellerModal-hint">
            <i className="fab fa-github" /> {this.t('github_connect_hint')}
          </p>
          <Button className="Button" icon="fab fa-github" loading={this.connectingGithub} onclick={() => this.connectGithub()}>
            {this.t('github_connect')}
          </Button>
        </div>
      );
    }

    if (!this.ghReposLoaded) this.loadGithubRepos();
    return (
      <div className="MpSellerModal-github">
        <p className="MpSellerModal-hint">
          <i className="fab fa-github" /> {this.t('github_connected_as', { login: st.login })}{' '}
          <button type="button" className="MpSellerModal-linkBtn" onclick={() => this.disconnectGithub()}>
            {this.t('github_disconnect')}
          </button>
        </p>
        <div className="MpSellerModal-field">
          <label>{this.t('github_repo')}</label>
          {this.githubRepos.length > 0 ? (
            <select
              className="FormControl"
              value={this.form.github_repo}
              onchange={(e: Event) => (this.form.github_repo = (e.target as HTMLSelectElement).value)}
            >
              {[
                <option key="__static" value="">
                  {this.t('github_repo_choose')}
                </option>,
                // Repo já vinculado que não veio na lista carregada (lista
                // paginada, token expirado, repo renomeado): injeta como opção
                // para o select mostrar a seleção salva em vez do placeholder.
                ...(this.form.github_repo && !this.githubRepos.some((r) => r.full_name === this.form.github_repo)
                  ? [
                      <option key="__saved" value={this.form.github_repo}>
                        {this.form.github_repo}
                      </option>,
                    ]
                  : []),
                ...this.githubRepos.map((r) => (
                  <option key={r.full_name} value={r.full_name}>
                    {r.full_name}
                    {r.private ? ' \u{1F512}' : ''}
                  </option>
                )),
              ]}
            </select>
          ) : (
            <input
              className="FormControl"
              placeholder="owner/repo"
              value={this.form.github_repo}
              oninput={(e: InputEvent) => (this.form.github_repo = (e.target as HTMLInputElement).value.replace(/[^A-Za-z0-9._\-/]/g, ''))}
            />
          )}
          <small className="MpSellerModal-hint">{this.t('github_repo_hint')}</small>
        </div>
        {id ? (
          <Button
            className="Button"
            icon="fab fa-github"
            loading={this.importingGithub}
            disabled={!this.form.github_repo.trim()}
            onclick={() => this.importGithub(id)}
          >
            {this.t('github_import')}
          </Button>
        ) : (
          <small className="MpSellerModal-hint">{this.t('github_save_first')}</small>
        )}
      </div>
    );
  }

  async loadGithubStatus() {
    this.ghStatusLoaded = true;
    try {
      const r = await api('GET', '/marketplace/seller-github/status');
      this.githubStatus = r.data;
    } catch {
      this.githubStatus = null;
    }
    m.redraw();
  }

  async loadGithubRepos() {
    this.ghReposLoaded = true;
    try {
      const r = await api('GET', '/marketplace/seller-github/repos');
      this.githubRepos = r.data ?? [];
    } catch {
      this.githubRepos = [];
    }
    m.redraw();
  }

  async connectGithub() {
    this.connectingGithub = true;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/seller-github/authorize');
      if (r?.data?.url) {
        window.location.href = r.data.url;
        return;
      }
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, this.t(e?.response?.error || 'github_connect_failed', { fallback: this.t('github_connect_failed') }));
    }
    this.connectingGithub = false;
    m.redraw();
  }

  async disconnectGithub() {
    try {
      await api('POST', '/marketplace/seller-github/disconnect');
      this.githubStatus = this.githubStatus ? { ...this.githubStatus, connected: false, login: '' } : null;
      this.githubRepos = [];
      this.ghReposLoaded = false;
      this.form.github_repo = '';
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('github_import_failed'));
    }
  }

  renderFooter() {
    return (
      <div className="MpSellerModal-foot">
        <Button className="Button Button--primary" loading={this.saving} onclick={() => this.onsave()}>
          <i className="fas fa-save" /> {this.t('save')}
        </Button>
        <Button className="Button Button--text" onclick={() => this.hide()}>
          {this.t('cancel')}
        </Button>
      </div>
    );
  }

  onsubmit(e: Event) {
    e.preventDefault();
    this.onsave();
  }

  async onsave() {
    const name = this.form.name.trim();
    if (!name) {
      app.alerts.show({ type: 'error' }, this.t('name_required'));
      this.activeTab = 'basic';
      return;
    }

    this.saving = true;
    m.redraw();

    let id = this.attrs.product?.id;
    try {
      // Livro é digital por baixo: manda type=digital + os metadados do livro.
      const isBook = this.form.type === 'book';
      const payload: Record<string, unknown> = {
        name,
        type: isBook ? 'digital' : this.form.type,
        price: this.form.price,
        description: this.form.description,
        active: this.form.active,
      };
      if (isBook) {
        payload.book = {
          authors: this.form.book_authors.trim(),
          format: this.form.book_format,
          language: this.form.book_language.trim(),
        };
      }
      if (this.form.category_id) payload.category_id = this.form.category_id;
      if (this.form.type === 'physical') {
        payload.shipping_cost = this.form.shipping_cost;
        payload.stock = this.form.stock;
      }
      if (this.form.type === 'digital' && this.isComposerEnabled()) {
        payload.package_name = this.composerOn ? this.form.package_name : '';
        // O repo do GitHub serve para importar versões independente do toggle de
        // composer, então é enviado sempre com o valor atual do campo — nunca
        // zerado ao desligar o composer (era o que apagava o vínculo salvo).
        payload.github_repo = this.form.github_repo || '';
      }
      if (id) {
        await api('PATCH', `/marketplace/my/products/${id}`, payload);
      } else {
        const r = await api('POST', '/marketplace/my/products', payload);
        id = r?.data?.id;
      }
    } catch (err: any) {
      this.saving = false;
      m.redraw();
      const code = err?.response?.error || 'save_failed';
      app.alerts.show({ type: 'error' }, this.t(code, { fallback: this.t('save_failed') }));
      return;
    }

    // Produto salvo. O arquivo é enviado depois de existir o id; uma falha aqui
    // não desfaz o produto — avisamos mas seguimos.
    if (this.digitalFile && id) {
      try {
        await this.uploadFile(id, this.digitalFile);
      } catch {
        app.alerts.show({ type: 'error' }, this.t('file_upload_failed'));
      }
    }

    if (this.imageFile && id) {
      try {
        await this.uploadImage(id, this.imageFile);
      } catch {
        app.alerts.show({ type: 'error' }, this.t('image_upload_failed'));
      }
    }

    this.saving = false;
    app.alerts.show({ type: 'success' }, this.t('saved'));
    this.attrs.onSaved();
    this.hide();
  }

  async deleteFile(id: number) {
    this.removingFile = true;
    m.redraw();
    try {
      await api('DELETE', `/marketplace/my/products/${id}/file`);
      this.fileRemoved = true;
      app.alerts.show({ type: 'success' }, this.t('file_removed'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('remove_file_failed'));
    } finally {
      this.removingFile = false;
      m.redraw();
    }
  }

  async uploadImage(id: number, file: File): Promise<void> {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(app.forum.attribute('apiUrl') + `/marketplace/my/products/${id}/image`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-Token': app.session.csrfToken },
      body: fd,
    });
    if (!res.ok) throw new Error('image_upload_failed');
  }

  uploadFile(id: number, file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      this.uploadingFile = true;
      this.uploadProgress = 0;
      m.redraw();
      const fd = new FormData();
      fd.append('file', file);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', app.forum.attribute('apiUrl') + `/marketplace/my/products/${id}/file`);
      xhr.withCredentials = true;
      xhr.setRequestHeader('X-CSRF-Token', app.session.csrfToken);
      xhr.upload.onprogress = (ev: ProgressEvent) => {
        if (ev.lengthComputable) {
          this.uploadProgress = Math.round((ev.loaded / ev.total) * 100);
          m.redraw();
        }
      };
      xhr.onload = () => {
        this.uploadingFile = false;
        m.redraw();
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error('upload_failed'));
      };
      xhr.onerror = () => {
        this.uploadingFile = false;
        m.redraw();
        reject(new Error('upload_failed'));
      };
      xhr.send(fd);
    });
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
}
