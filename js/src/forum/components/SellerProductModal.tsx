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
  price: number;
  description: string | null;
  image: string | null;
  active: boolean;
  has_file: boolean;
  original_filename: string | null;
  file_size: number | null;
};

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
  form = { name: '', price: 0, description: '', image: '', active: true };
  digitalFile: File | null = null;
  imageFile: File | null = null;
  imagePreview: string | null = null;
  uploadingFile = false;
  uploadProgress = 0;
  saving = false;
  activeTab: TabKey = 'basic';
  dragOver: 'image' | 'digital' | null = null;

  oninit(vnode: Mithril.Vnode<Attrs, this>) {
    super.oninit(vnode);
    const p = this.attrs.product;
    if (p) {
      this.form = {
        name: p.name || '',
        price: p.price || 0,
        description: p.description || '',
        image: p.image || '',
        active: !!p.active,
      };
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
      { k: 'delivery', icon: 'fa-cloud-download-alt', label: this.t('tab_delivery') as unknown as string },
    ];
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
        <div className="MpSellerModal-field">
          <label>{this.t('field_name')}</label>
          <input
            className="FormControl"
            value={this.form.name}
            oninput={(e: InputEvent) => (this.form.name = (e.target as HTMLInputElement).value)}
          />
        </div>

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
            <img src={preview} alt="" onerror={(e: Event) => ((e.target as HTMLImageElement).style.display = 'none')} />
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
        ) : current?.has_file ? (
          <div className="MpSellerModal-fileChip">
            <i className="fas fa-file-alt" />
            <div className="MpSellerModal-fileChip-info">
              <strong>{current.original_filename || this.t('current_file')}</strong>
              <small>{this.t('replace_hint')}</small>
            </div>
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

        {this.uploadingFile && (
          <div className="MpSellerModal-progress">
            <span style={{ width: this.uploadProgress + '%' }} />
            <small>{this.uploadProgress}%</small>
          </div>
        )}
      </div>
    );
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
      const payload = { name, price: this.form.price, description: this.form.description, active: this.form.active };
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
