import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';

interface Attrs {
  productId: number;
  onBack?: () => void;
}

type Version = {
  id: number;
  version: string;
  file_path: string | null;
  original_filename: string | null;
  file_size: number;
  changelog: string | null;
  released_at: string | null;
  is_current: boolean;
};

/**
 * Página dedicada de arquivos e controle de versão de um produto.
 * Junta upload, lista de versões, edição inline, remoção e "tornar atual"
 * em UMA única interface — resolve o problema de ter isso espalhado em
 * abas do modal de produto.
 */
export default class ProductFilesView {
  attrs!: Attrs;
  product: any = null;
  versions: Version[] = [];
  loading = true;

  // Formulário de novo upload
  newVersion = '';
  newChangelog = '';
  newDownloadLimit = 5;
  newFile: File | null = null;
  uploading = false;
  uploadStage: 'idle' | 'uploading' | 'processing' | 'done' = 'idle';
  uploadProgress = 0;     // 0-100
  lastProcessing: any = null;
  dragOver = false;

  // Edição inline
  editingVersion: string | null = null;
  editingChangelog = '';

  oninit(vnode: { attrs: Attrs }) {
    this.attrs = vnode.attrs;
    this.load();
  }

  t(k: string, vars?: any) { return app.translator.trans('ramon-marketplace.admin.files.' + k, vars); }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const [p, v] = await Promise.all([
        api('GET', '/marketplace/admin/products?limit=500'),
        api('GET', `/marketplace/admin/products/${this.attrs.productId}/versions`),
      ]);
      this.product = (p.data ?? []).find((x: any) => x.id === this.attrs.productId);
      this.versions = v.data ?? [];
      // Pré-preenche próxima versão se vazio
      if (! this.newVersion && this.versions.length > 0) {
        this.newVersion = this.suggestNextVersion(this.versions[0].version);
      }
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /** Incrementa o patch (1.2.3 → 1.2.4) como sugestão. */
  suggestNextVersion(current: string): string {
    const parts = current.split('.');
    if (parts.length === 3) {
      const patch = parseInt(parts[2], 10);
      if (!isNaN(patch)) return `${parts[0]}.${parts[1]}.${patch + 1}`;
    }
    return '';
  }

  formatSize(bytes: number): string {
    if (!bytes) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  }

  async uploadNew() {
    if (this.uploading || !this.newFile) return;
    if (!this.newVersion.trim()) {
      app.alerts.show({ type: 'error' }, this.t('version_required'));
      return;
    }
    this.uploading = true;
    this.uploadStage = 'uploading';
    this.uploadProgress = 0;
    m.redraw();

    try {
      const fd = new FormData();
      fd.append('file', this.newFile);
      fd.append('version', this.newVersion.trim());
      fd.append('changelog', this.newChangelog);
      fd.append('download_limit', String(this.newDownloadLimit));

      // XMLHttpRequest pra ter onprogress real (fetch ainda não tem
      // streaming progress estável em todos browsers). Quando bytes
      // terminam de subir, mudamos pro stage "processing" — server vai
      // processar (extrair, injetar licença, ofuscar, recompactar).
      const json: any = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', app.forum.attribute('apiUrl') + `/marketplace/admin/products/${this.attrs.productId}/file`);
        xhr.withCredentials = true;
        xhr.setRequestHeader('X-CSRF-Token', app.session.csrfToken);

        xhr.upload.onprogress = (e: ProgressEvent) => {
          if (e.lengthComputable) {
            this.uploadProgress = Math.round((e.loaded / e.total) * 100);
            m.redraw();
          }
        };
        xhr.upload.onload = () => {
          // Bytes 100% no servidor — agora ele está processando
          this.uploadStage = 'processing';
          this.uploadProgress = 100;
          m.redraw();
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try { resolve(JSON.parse(xhr.responseText || '{}')); }
            catch { reject(new Error('invalid_response')); }
          } else {
            reject(new Error(xhr.responseText || 'upload_failed_' + xhr.status));
          }
        };
        xhr.onerror = () => reject(new Error('network_error'));
        xhr.onabort = () => reject(new Error('aborted'));
        xhr.send(fd);
      });

      this.uploadStage = 'done';
      const proc = json?.data?.processing ?? null;
      this.lastProcessing = proc;

      // Mensagem rica mostrando o que o post-processor fez
      let msg = this.t('uploaded') as any;
      if (proc) {
        const parts: string[] = [];
        if (proc.license_injected) parts.push(this.t('license_injected') as any || 'licença injetada');
        if (proc.obfuscated_count) parts.push((this.t('obfuscated_n', { n: proc.obfuscated_count }) as any) || `${proc.obfuscated_count} PHP ofuscados`);
        if (proc.normalized) parts.push(this.t('paths_normalized') as any || 'paths normalizados');
        if (parts.length) msg = msg + ' — ' + parts.join(', ');
      }
      app.alerts.show({ type: 'success' }, msg);

      this.newVersion = '';
      this.newChangelog = '';
      this.newFile = null;
      await this.load();
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, this.t('upload_error') + ': ' + (e?.message || ''));
    } finally {
      this.uploading = false;
      this.uploadStage = 'idle';
      this.uploadProgress = 0;
      m.redraw();
    }
  }

  async makeCurrent(v: Version) {
    if (!window.confirm(this.t('confirm_make_current', { version: v.version }) as string)) return;
    try {
      await api('PATCH', `/marketplace/admin/products/${this.attrs.productId}/versions/${encodeURIComponent(v.version)}`, { make_current: true });
      await this.load();
      app.alerts.show({ type: 'success' }, this.t('set_current'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
  }

  startEdit(v: Version) {
    this.editingVersion = v.version;
    this.editingChangelog = v.changelog || '';
  }

  async saveEdit(v: Version) {
    try {
      await api('PATCH', `/marketplace/admin/products/${this.attrs.productId}/versions/${encodeURIComponent(v.version)}`, { changelog: this.editingChangelog });
      v.changelog = this.editingChangelog;
      this.editingVersion = null;
      app.alerts.show({ type: 'success' }, this.t('saved'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
    m.redraw();
  }

  async deleteVersion(v: Version) {
    if (!window.confirm(this.t('confirm_delete', { version: v.version }) as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/products/${this.attrs.productId}/versions/${encodeURIComponent(v.version)}`);
      app.alerts.show({ type: 'success' }, this.t('deleted'));
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
  }

  /**
   * Baixa o ZIP da versão. Dois modos:
   *  - `obfuscated=false` (default): ZIP ORIGINAL do disco, sem injeção
   *    de license_key e sem obfuscação. Útil pra backup e inspeção.
   *  - `obfuscated=true`: ZIP com `.marketplace/license.php` injetado
   *    e ofuscado (mesmo pipeline do download de cliente, mas com chave
   *    demo). Útil pra inspecionar o que o cliente realmente recebe.
   *
   * Endpoint admin valida `isAdmin()`, faz rate-limit (30/5min por admin)
   * e loga cada download (variante incluída) para auditoria.
   *
   * Como o endpoint exige session cookie do Flarum admin, abrimos a URL
   * no browser — ele envia o cookie automático e dispara o download.
   */
  downloadVersion(v: Version, obfuscated = false) {
    const params = obfuscated ? '?obfuscated=1' : '';
    const url = app.forum.attribute('apiUrl')
      + `/marketplace/admin/products/${this.attrs.productId}/versions/${encodeURIComponent(v.version)}/download`
      + params;
    const win = window.open(url, '_blank');
    if (!win) window.location.href = url;
  }

  async deleteAllFiles() {
    if (!window.confirm(this.t('confirm_delete_all') as string)) return;
    try {
      await api('DELETE', `/marketplace/admin/products/${this.attrs.productId}/file?all=1`);
      app.alerts.show({ type: 'success' }, this.t('all_deleted'));
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
  }

  renderProgress() {
    const stages: Array<['uploading' | 'processing' | 'done', string, string]> = [
      ['uploading',  'fa-cloud-upload-alt',     this.t('stage_uploading')  as any || 'Enviando arquivo'],
      ['processing', 'fa-cogs',                 this.t('stage_processing') as any || 'Analisando ZIP & injetando licença'],
      ['done',       'fa-check-circle',         this.t('stage_done')       as any || 'Concluído'],
    ];
    const currentIdx = stages.findIndex(([s]) => s === this.uploadStage);

    return (
      <div className="MpUploadProgress">
        <ol className="MpUploadProgress-stages">
          {stages.map(([stage, icon, label], idx) => {
            const state = idx < currentIdx ? 'done' : idx === currentIdx ? 'active' : 'pending';
            return (
              <li key={stage} className={'MpUploadProgress-stage is-' + state}>
                <span className="MpUploadProgress-icon">
                  <i className={'fas ' + (state === 'active' && stage !== 'done' ? 'fa-circle-notch fa-spin' : icon)} />
                </span>
                <span className="MpUploadProgress-label">{label}</span>
              </li>
            );
          })}
        </ol>
        {this.uploadStage === 'uploading' && (
          <div className="MpUploadProgress-bar">
            <span style={{ width: this.uploadProgress + '%' }} />
            <small>{this.uploadProgress}%</small>
          </div>
        )}
        {this.uploadStage === 'processing' && (
          <small className="MpUploadProgress-hint">
            <i className="fas fa-info-circle" /> {this.t('processing_hint') || 'Extraindo arquivos, normalizando paths, injetando validador de licença e ofuscando código PHP. Pode levar alguns segundos em ZIPs maiores.'}
          </small>
        )}
      </div>
    );
  }

  view() {
    if (this.loading) return <LoadingIndicator />;
    if (!this.product) {
      return (
        <div className="MarketplaceAdmin-emptyHint">
          <i className="fas fa-exclamation-triangle" />
          <p>{this.t('product_not_found')}</p>
        </div>
      );
    }

    return (
      <div className="MarketplaceAdmin-productFiles">
        <div className="MarketplaceAdmin-header">
          <h2>
            {this.attrs.onBack && (
              <button
                type="button"
                className="Button Button--text"
                style={{ marginRight: 8, color: 'var(--mp-muted)' }}
                onclick={() => this.attrs.onBack?.()}
              >
                <i className="fas fa-arrow-left" />
              </button>
            )}
            {this.t('title')}
            <small style={{ color: 'var(--mp-muted)', fontSize: 14, fontWeight: 400, marginLeft: 10 }}>
              {this.product.name}
              {this.product.package_name && <> · <code>{this.product.package_name}</code></>}
            </small>
          </h2>
          {this.versions.length > 0 && (
            <button
              type="button"
              className="Button Button--text"
              style={{ color: 'var(--mp-danger)' }}
              onclick={() => this.deleteAllFiles()}
            >
              <i className="fas fa-trash" /> {this.t('delete_all')}
            </button>
          )}
        </div>

        {this.renderUploadForm()}
        {this.renderVersionsTable()}
      </div>
    );
  }

  renderUploadForm() {
    return (
      <section className="MarketplaceAdmin-uploadBox">
        <h3><i className="fas fa-cloud-upload-alt" /> {this.t('upload_new_version')}</h3>
        <p className="helpText">{this.t('upload_hint')}</p>

        <div className="MarketplaceAdmin-uploadGrid">
          <div className="Form-group">
            <label>{this.t('version')} *</label>
            <input
              className="FormControl"
              placeholder="1.0.0"
              value={this.newVersion}
              oninput={(e: InputEvent) => (this.newVersion = (e.target as HTMLInputElement).value)}
            />
            <small className="helpText">{this.t('version_hint')}</small>
          </div>
          <div className="Form-group">
            <label>{this.t('download_limit')}</label>
            <input
              className="FormControl"
              type="number"
              min="0"
              value={this.newDownloadLimit}
              oninput={(e: InputEvent) => (this.newDownloadLimit = Number((e.target as HTMLInputElement).value))}
            />
            <small className="helpText">{this.t('download_limit_hint')}</small>
          </div>
        </div>

        <div className="Form-group">
          <label>{this.t('changelog')}</label>
          <textarea
            className="FormControl"
            rows="3"
            placeholder={this.t('changelog_placeholder') as string}
            value={this.newChangelog}
            oninput={(e: InputEvent) => (this.newChangelog = (e.target as HTMLTextAreaElement).value)}
          />
        </div>

        <div
          className={`MarketplaceDropzone ${this.dragOver ? 'dragover' : ''}`}
          ondragover={(e: DragEvent) => { e.preventDefault(); this.dragOver = true; }}
          ondragleave={() => (this.dragOver = false)}
          ondrop={(e: DragEvent) => {
            e.preventDefault();
            this.dragOver = false;
            const f = e.dataTransfer?.files?.[0];
            if (f) this.newFile = f;
          }}
        >
          <input
            type="file"
            onchange={(e: Event) => (this.newFile = (e.target as HTMLInputElement).files?.[0] ?? null)}
          />
          {this.newFile ? (
            <div className="MarketplaceDropzone-file-info">
              <i className="fas fa-file-archive MarketplaceDropzone-icon" />
              <div className="MarketplaceDropzone-title">
                <strong>{this.newFile.name}</strong>
              </div>
              <div className="MarketplaceDropzone-hint">{this.formatSize(this.newFile.size)}</div>
            </div>
          ) : (
            <>
              <i className="fas fa-file-upload MarketplaceDropzone-icon" />
              <div className="MarketplaceDropzone-title">
                {this.t('drop_or_click')} <strong>{this.t('choose_file')}</strong>
              </div>
              <div className="MarketplaceDropzone-hint">{this.t('file_hint')}</div>
            </>
          )}
        </div>

        <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
          <Button
            className="Button Button--primary"
            loading={this.uploading}
            disabled={!this.newFile || !this.newVersion.trim()}
            onclick={() => this.uploadNew()}
          >
            <i className="fas fa-upload" /> {this.t('upload_button')}
          </Button>
          {this.newFile && !this.uploading && (
            <button
              type="button"
              className="Button Button--text"
              onclick={() => { this.newFile = null; m.redraw(); }}
            >
              {this.t('clear')}
            </button>
          )}
        </div>

        {this.uploading && this.renderProgress()}
      </section>
    );
  }

  renderVersionsTable() {
    return (
      <section className="MarketplaceAdmin-versionsSection">
        <h3><i className="fas fa-code-branch" /> {this.t('all_versions')} ({this.versions.length})</h3>
        {this.versions.length === 0 ? (
          <div className="MarketplaceAdmin-emptyHint">
            <i className="fas fa-code-branch" />
            <p>{this.t('no_versions')}</p>
            <small className="helpText">{this.t('no_versions_hint')}</small>
          </div>
        ) : (
          <table className="MarketplaceAdmin-table MarketplaceAdmin-versionsTable">
            <thead>
              <tr>
                <th>{this.t('version')}</th>
                <th>{this.t('released')}</th>
                <th>{this.t('file')}</th>
                <th>{this.t('changelog')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.versions.map((v) => (
                <tr key={v.id} className={v.is_current ? 'is-current' : ''}>
                  <td>
                    <code>{v.version}</code>
                    {v.is_current && (
                      <span className="MarketplaceBadge MarketplaceBadge--paid" style={{ marginLeft: 6, fontSize: 9 }}>
                        {this.t('current')}
                      </span>
                    )}
                  </td>
                  <td>
                    <small>{v.released_at ? new Date(v.released_at).toLocaleDateString() : '—'}</small>
                  </td>
                  <td>
                    {v.file_path ? (
                      <small style={{ color: 'var(--mp-muted)' }} title={v.original_filename || ''}>
                        <i className="fas fa-file-archive" /> {this.formatSize(v.file_size)}
                      </small>
                    ) : (
                      <small style={{ color: 'var(--mp-warning)' }}>{this.t('no_file')}</small>
                    )}
                  </td>
                  <td style={{ maxWidth: 300 }}>
                    {this.editingVersion === v.version ? (
                      <textarea
                        className="FormControl"
                        rows="3"
                        value={this.editingChangelog}
                        oninput={(e: InputEvent) => (this.editingChangelog = (e.target as HTMLTextAreaElement).value)}
                      />
                    ) : (
                      <small title={v.changelog || ''}>
                        {v.changelog
                          ? (v.changelog.length > 80 ? v.changelog.substring(0, 80) + '…' : v.changelog)
                          : <em style={{ color: 'var(--mp-muted)' }}>—</em>}
                      </small>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {this.editingVersion === v.version ? (
                      <>
                        <button type="button" className="Button Button--text" onclick={() => this.saveEdit(v)}>
                          <i className="fas fa-check" /> {this.t('save')}
                        </button>
                        <button type="button" className="Button Button--text" onclick={() => { this.editingVersion = null; }}>
                          <i className="fas fa-times" />
                        </button>
                      </>
                    ) : (
                      <>
                        {v.file_path && (
                          <>
                            <button
                              type="button"
                              className="Button Button--text"
                              title={this.t('download') as string || 'Baixar ZIP original'}
                              onclick={() => this.downloadVersion(v, false)}
                            >
                              <i className="fas fa-download" />
                            </button>
                            <button
                              type="button"
                              className="Button Button--text"
                              title={this.t('download_obfuscated') as string || 'Baixar ZIP ofuscado (preview do que o cliente recebe)'}
                              onclick={() => this.downloadVersion(v, true)}
                            >
                              <i className="fas fa-shield-alt" />
                            </button>
                          </>
                        )}
                        {!v.is_current && v.file_path && (
                          <button type="button" className="Button Button--text" title={this.t('make_current') as string} onclick={() => this.makeCurrent(v)}>
                            <i className="fas fa-star" />
                          </button>
                        )}
                        <button type="button" className="Button Button--text" title={this.t('edit') as string} onclick={() => this.startEdit(v)}>
                          <i className="fas fa-pen" />
                        </button>
                        <button type="button" className="Button Button--text" style={{ color: 'var(--mp-danger)' }} title={this.t('delete') as string} onclick={() => this.deleteVersion(v)}>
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
      </section>
    );
  }
}
