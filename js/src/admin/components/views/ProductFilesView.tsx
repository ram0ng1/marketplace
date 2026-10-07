import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';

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
  uploadProgress = 0; // 0-100
  lastProcessing: any = null;
  dragOver = false;

  // Edição inline
  editingVersion: string | null = null;
  editingChangelog = '';

  // GitHub
  githubConnected = false;
  githubRepos: string[] = [];
  githubRepo = '';
  webhookSecret = '';
  webhookUrl = '';
  webhookInstalled = false;
  installingWebhook = false;
  rotatingWebhook = false;
  githubLoaded = false;
  savingRepo = false;
  syncing = false;

  oninit(vnode: { attrs: Attrs }) {
    this.attrs = vnode.attrs;
    this.load();
  }

  hasGithubRepo(): boolean {
    return !!(this.githubRepo && this.githubRepo.trim());
  }

  isComposer(): boolean {
    return !!(this.product && this.product.package_name);
  }

  async loadGithub() {
    this.githubLoaded = true;
    try {
      const st = await api('GET', '/marketplace/admin/github/status');
      this.githubConnected = !!st?.data?.connected;
      this.loadProductWebhook();
      if (this.githubConnected) {
        const r = await api('GET', '/marketplace/admin/github/repos');
        this.githubRepos = (r.data ?? []).map((x: any) => x.full_name).filter(Boolean);
      }
    } catch {
      this.githubConnected = false;
    }
    m.redraw();
  }

  async loadProductWebhook() {
    try {
      const w = await api('GET', `/marketplace/admin/products/${this.attrs.productId}/webhook`);
      this.webhookSecret = w?.data?.secret || '';
      this.webhookUrl = w?.data?.payload_url || '';
      this.webhookInstalled = !!w?.data?.installed;
    } catch {
      this.webhookSecret = '';
    }
    m.redraw();
  }

  async installProductWebhook(silent = false) {
    if (this.installingWebhook) return;
    this.installingWebhook = true;
    m.redraw();
    try {
      const r = await api('POST', `/marketplace/admin/products/${this.attrs.productId}/webhook/install`);
      this.webhookInstalled = !!r?.data?.installed;
      if (r?.data?.installed) {
        app.alerts.show({ type: 'success' }, this.t('webhook_install_ok') || 'Webhook instalado no repositório.');
      } else if (!silent) {
        const err = r?.data?.error;
        const key = err === 'not_connected' ? 'webhook_install_not_connected' : 'webhook_install_failed';
        app.alerts.show({ type: 'error' }, this.t(key) || 'Não foi possível instalar o webhook automaticamente. Configure manualmente abaixo.');
      }
    } catch {
      if (!silent) app.alerts.show({ type: 'error' }, this.t('webhook_install_failed') || 'Não foi possível instalar o webhook.');
    } finally {
      this.installingWebhook = false;
      m.redraw();
    }
  }

  async rotateProductWebhook() {
    if (this.rotatingWebhook) return;
    const ok = await confirmAsync({
      title: (this.t('webhook_rotate') as unknown as string) || 'Rotacionar secret',
      message:
        (this.t('webhook_rotate_confirm') as unknown as string) ||
        'Gerar um novo secret para este repositório? O webhook já configurado no GitHub precisará ser atualizado com o novo secret.',
      danger: true,
    });
    if (!ok) return;
    this.rotatingWebhook = true;
    m.redraw();
    try {
      const r = await api('POST', `/marketplace/admin/products/${this.attrs.productId}/webhook/rotate`);
      this.webhookSecret = r?.data?.secret || this.webhookSecret;
      app.alerts.show({ type: 'success' }, this.t('webhook_rotated') || 'Secret rotacionado.');
    } catch {
      app.alerts.show({ type: 'error' }, this.t('webhook_rotate_failed') || 'Não foi possível rotacionar.');
    } finally {
      this.rotatingWebhook = false;
      m.redraw();
    }
  }

  async saveRepo(repo: string) {
    this.githubRepo = repo;
    this.savingRepo = true;
    m.redraw();
    try {
      await api('PATCH', `/marketplace/admin/products/${this.attrs.productId}`, { github_repo: repo || null });
      if (this.product) this.product.github_repo = repo || null;
      app.alerts.show({ type: 'success' }, this.t('github_repo_saved'));
      // Vinculou um repo → tenta instalar o webhook automaticamente (best-effort;
      // se falhar por falta de conexão/permissão, o modo manual fica disponível).
      if (repo) await this.installProductWebhook(true);
      this.loadProductWebhook();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    } finally {
      this.savingRepo = false;
      m.redraw();
    }
  }

  async unlinkRepo() {
    if (this.savingRepo) return;
    const ok = await confirmAsync({
      title: (this.t('github_unlink') as unknown as string) || 'Desvincular',
      message:
        (this.t('github_unlink_confirm') as unknown as string) ||
        'Desvincular o repositório? As versões já importadas continuam disponíveis; você pode vincular outro repositório depois.',
      danger: true,
    });
    if (!ok) return;
    await this.saveRepo('');
  }

  async syncReleases(force = false) {
    if (this.syncing || !this.hasGithubRepo()) return;
    if (force && !confirm(this.t('github_force_confirm') as unknown as string)) return;
    this.syncing = true;
    m.redraw();
    try {
      await api('PATCH', `/marketplace/admin/products/${this.attrs.productId}`, { github_repo: this.githubRepo });
      // O import roda INLINE com teto de releases e de tempo por chamada
      // (anti-timeout). Se o backend sinalizar `truncated`, repete a partir do
      // `cursor` devolvido até concluir: um primeiro sync grande (ou um force)
      // termina sem depender de worker de fila.
      let after: string | null = null;
      for (let i = 0; i < 50; i++) {
        const r = await api('POST', `/marketplace/admin/products/${this.attrs.productId}/github/import`, { force, after });
        if (!r?.data?.truncated) break;
        after = r.data.cursor ?? null;
      }
      await this.load();
      app.alerts.show({ type: 'success' }, this.t('github_synced'));
    } catch (e: any) {
      const code = e?.response?.error;
      const key = code === 'not_composer' ? 'github_not_composer' : code === 'no_repo' ? 'github_no_repo' : 'github_sync_failed';
      app.alerts.show({ type: 'error' }, this.t(key));
    } finally {
      this.syncing = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.files.' + k, vars);
  }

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
      this.githubRepo = this.product?.github_repo || '';
      if (!this.githubLoaded && this.isComposer()) this.loadGithub();
      // Pré-preenche próxima versão se vazio
      if (!this.newVersion && this.versions.length > 0) {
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
    if (!bytes) return '-';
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
            try {
              resolve(JSON.parse(xhr.responseText || '{}'));
            } catch {
              reject(new Error('invalid_response'));
            }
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
      let msg: string = (this.t('uploaded') as unknown as string) || 'enviado';
      if (proc) {
        const parts: string[] = [];
        if (proc.license_injected) parts.push((this.t('license_injected') as unknown as string) || 'licença injetada');
        if (proc.obfuscated_count)
          parts.push((this.t('obfuscated_n', { n: proc.obfuscated_count }) as unknown as string) || `${proc.obfuscated_count} PHP ofuscados`);
        if (proc.normalized) parts.push((this.t('paths_normalized') as unknown as string) || 'paths normalizados');
        if (parts.length) msg = msg + ' - ' + parts.join(', ');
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
    const ok = await confirmAsync({
      title: (this.t('confirm_make_current_title') as unknown as string) || 'Definir versão atual',
      message: this.t('confirm_make_current', { version: v.version }) as unknown as string,
      confirmLabel: (this.t('set_current_action') as unknown as string) || 'Definir',
    });
    if (!ok) return;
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
      await api('PATCH', `/marketplace/admin/products/${this.attrs.productId}/versions/${encodeURIComponent(v.version)}`, {
        changelog: this.editingChangelog,
      });
      v.changelog = this.editingChangelog;
      this.editingVersion = null;
      app.alerts.show({ type: 'success' }, this.t('saved'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('error'));
    }
    m.redraw();
  }

  async deleteVersion(v: Version) {
    const ok = await confirmAsync({
      title: (this.t('confirm_delete_title') as unknown as string) || 'Excluir versão',
      message: this.t('confirm_delete', { version: v.version }) as unknown as string,
      confirmLabel: (this.t('confirm_delete_action') as unknown as string) || 'Excluir',
      danger: true,
    });
    if (!ok) return;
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
    const url =
      app.forum.attribute('apiUrl') +
      `/marketplace/admin/products/${this.attrs.productId}/versions/${encodeURIComponent(v.version)}/download` +
      params;
    const win = window.open(url, '_blank');
    if (!win) window.location.href = url;
  }

  async deleteAllFiles() {
    const ok = await confirmAsync({
      title: (this.t('confirm_delete_all_title') as unknown as string) || 'Excluir todos os arquivos',
      message: this.t('confirm_delete_all') as unknown as string,
      confirmLabel: (this.t('confirm_delete_action') as unknown as string) || 'Excluir tudo',
      danger: true,
    });
    if (!ok) return;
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
      ['uploading', 'fa-cloud-upload-alt', (this.t('stage_uploading') as unknown as string) || 'Enviando arquivo'],
      ['processing', 'fa-cogs', (this.t('stage_processing') as unknown as string) || 'Analisando ZIP & injetando licença'],
      ['done', 'fa-check-circle', (this.t('stage_done') as unknown as string) || 'Concluído'],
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
            <i className="fas fa-info-circle" />{' '}
            {this.t('processing_hint') ||
              'Extraindo arquivos, normalizando paths, injetando validador de licença e ofuscando código PHP. Pode levar alguns segundos em ZIPs maiores.'}
          </small>
        )}
      </div>
    );
  }

  view() {
    if (this.loading) return <Skeleton variant="table" rows={5} />;
    if (!this.product) {
      return (
        <div className="MpEmpty">
          <i className="fas fa-exclamation-triangle" />
          <h3>{this.t('product_not_found')}</h3>
        </div>
      );
    }

    return (
      <div className="MpFiles">
        {/* Breadcrumb compacto Stripe-style: "← Produtos · Nome do produto" */}
        {this.attrs.onBack && (
          <button type="button" className="MpFiles-back" onclick={() => this.attrs.onBack?.()}>
            <i className="fas fa-arrow-left" /> {this.t('back') || 'Voltar'}
          </button>
        )}

        <div className="MpFiles-head">
          <div>
            <h2>{this.t('title')}</h2>
            <p className="MpFiles-subtitle">
              {this.product.name}
              {this.product.package_name && (
                <>
                  {' '}
                  <span className="MpFiles-sep">·</span> <code>{this.product.package_name}</code>
                </>
              )}
            </p>
          </div>
          {this.versions.length > 0 && (
            <button type="button" className="MpFiles-dangerLink" onclick={() => this.deleteAllFiles()}>
              <i className="fas fa-trash" /> {this.t('delete_all')}
            </button>
          )}
        </div>

        {this.isComposer() && this.renderGithubPanel()}
        {this.hasGithubRepo() ? this.renderGithubManaged() : this.renderUploadForm()}
        {this.renderVersionsTable()}
      </div>
    );
  }

  renderGithubPanel() {
    return (
      <section className="MpCard MpFiles-githubCard">
        <header className="MpCard-head">
          <h3>
            <i className="fab fa-github" /> {this.t('github_title') || 'GitHub'}
          </h3>
          <p>{this.t('github_hint') || 'Importe as releases direto do GitHub - substitui o upload manual e poupa armazenamento.'}</p>
        </header>
        <div className="MpCard-body">
          {!this.githubConnected ? (
            <div className="MarketplaceAdmin-note MarketplaceAdmin-note--warn">
              <i className="fas fa-exclamation-triangle" />
              <span>{this.t('github_not_connected') || 'Conecte sua conta GitHub em Configurações → GitHub para escolher um repositório.'}</span>
            </div>
          ) : this.hasGithubRepo() ? (
            <div className="Form-group">
              <label>{this.t('github_repo_field') || 'Repositório vinculado'}</label>
              <p className="helpText">
                <i className="fab fa-github" /> {this.t('github_linked_to') || 'Vinculado a'} <code>{this.githubRepo}</code>
              </p>
              <div className="MarketplaceAdmin-uploadRow">
                <Button className="Button Button--primary" icon="fas fa-sync-alt" loading={this.syncing} onclick={() => this.syncReleases(false)}>
                  {this.t('github_sync') || 'Sincronizar releases'}
                </Button>
                <Button
                  className="Button"
                  icon="fas fa-rotate"
                  disabled={this.syncing}
                  onclick={() => this.syncReleases(true)}
                  title={this.t('github_force_help') as unknown as string}
                >
                  {this.t('github_force') || 'Forçar reimportação'}
                </Button>
                <Button className="Button" icon="fas fa-link-slash" loading={this.savingRepo} onclick={() => this.unlinkRepo()}>
                  {this.t('github_unlink') || 'Desvincular'}
                </Button>
              </div>
              {this.webhookSecret ? this.renderWebhookHint() : null}
            </div>
          ) : (
            <div className="Form-group">
              <label>{this.t('github_repo_field') || 'Repositório vinculado'}</label>
              <div className="MarketplaceAdmin-uploadRow">
                <select
                  className="FormControl"
                  value={this.githubRepo}
                  disabled={this.savingRepo}
                  onchange={(e: Event) => this.saveRepo((e.target as HTMLSelectElement).value)}
                >
                  {[
                    <option key="__static" value="">
                      {this.t('github_repo_choose') || '- selecione -'}
                    </option>,
                    ...this.githubRepos.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    )),
                  ]}
                </select>
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  renderWebhookHint() {
    if (this.webhookInstalled) {
      return (
        <div className="MpFiles-webhookHint helpText">
          <p>
            <i className="fas fa-circle-check" />{' '}
            {this.t('webhook_installed') || 'Webhook instalado automaticamente neste repositório. Releases importam na hora.'}{' '}
            <button type="button" className="MpAdminBtn MpAdminBtn--text" disabled={this.rotatingWebhook} onclick={() => this.rotateProductWebhook()}>
              <i className="fas fa-rotate" /> {this.t('webhook_rotate') || 'Rotacionar secret'}
            </button>{' '}
            <button
              type="button"
              className="MpAdminBtn MpAdminBtn--text"
              disabled={this.installingWebhook}
              onclick={() => this.installProductWebhook()}
            >
              <i className="fas fa-plug" /> {this.t('webhook_reinstall') || 'Reinstalar'}
            </button>
          </p>
        </div>
      );
    }

    return (
      <div className="MpFiles-webhookHint helpText">
        <p>
          {this.t('webhook_hint') ||
            'Instale o webhook neste repositório para importar a release no instante em que for publicada, sem esperar o sync.'}
        </p>
        <Button className="Button Button--primary" icon="fas fa-plug" loading={this.installingWebhook} onclick={() => this.installProductWebhook()}>
          {this.t('webhook_install') || 'Instalar webhook automaticamente'}
        </Button>
        <details className="MpFiles-webhookManual">
          <summary>{this.t('webhook_manual') || 'Ou configurar manualmente'}</summary>
          <p>
            {app.translator.trans('ramon-marketplace.admin.settings.github_webhook_url_label')}: <code>{this.webhookUrl}</code>
          </p>
          <p>
            {app.translator.trans('ramon-marketplace.admin.settings.github_webhook_secret_label')}: <code>{this.webhookSecret}</code>{' '}
            <button type="button" className="MpAdminBtn MpAdminBtn--text" disabled={this.rotatingWebhook} onclick={() => this.rotateProductWebhook()}>
              <i className="fas fa-rotate" /> {this.t('webhook_rotate') || 'Rotacionar'}
            </button>
          </p>
          <p>
            {this.t('webhook_setup') ||
              'No GitHub do repositório: Settings → Webhooks → Add webhook. Content type: application/json, evento "Releases".'}
          </p>
        </details>
      </div>
    );
  }

  renderGithubManaged() {
    return (
      <section className="MpCard">
        <div className="MpCard-body">
          <div className="MarketplaceAdmin-note">
            <i className="fab fa-github" />
            <span>
              {this.t('github_replaces_local') ||
                'As versões deste produto vêm do GitHub. O upload manual fica desativado para poupar armazenamento - use "Sincronizar releases" acima.'}
            </span>
          </div>
        </div>
      </section>
    );
  }

  renderUploadForm() {
    return (
      <section className="MpCard MpFiles-uploadCard">
        <header className="MpCard-head">
          <h3>{this.t('upload_new_version')}</h3>
          <p>{this.t('upload_hint')}</p>
        </header>

        <div className="MpCard-body">
          <div className="MpFiles-formGrid">
            <div className="Form-group">
              <label>
                {this.t('version')} <span className="MpFiles-req">*</span>
              </label>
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
              className="FormControl MpFiles-changelog"
              rows="3"
              placeholder={this.t('changelog_placeholder') as unknown as string}
              value={this.newChangelog}
              oninput={(e: InputEvent) => (this.newChangelog = (e.target as HTMLTextAreaElement).value)}
            />
          </div>

          <div
            className={'MpFiles-drop ' + (this.dragOver ? 'is-dragover ' : '') + (this.newFile ? 'has-file' : '')}
            ondragover={(e: DragEvent) => {
              e.preventDefault();
              this.dragOver = true;
            }}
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
              accept=".zip,application/zip"
              onchange={(e: Event) => (this.newFile = (e.target as HTMLInputElement).files?.[0] ?? null)}
            />
            {this.newFile ? (
              <div className="MpFiles-drop-file">
                <div className="MpFiles-drop-icon">
                  <i className="fas fa-file-archive" />
                </div>
                <div className="MpFiles-drop-meta">
                  <strong>{this.newFile.name}</strong>
                  <small>{this.formatSize(this.newFile.size)}</small>
                </div>
                <button
                  type="button"
                  className="MpFiles-drop-remove"
                  title={this.t('clear') as unknown as string}
                  onclick={(e: Event) => {
                    e.stopPropagation();
                    this.newFile = null;
                    m.redraw();
                  }}
                >
                  <i className="fas fa-times" />
                </button>
              </div>
            ) : (
              <div className="MpFiles-drop-empty">
                <div className="MpFiles-drop-icon">
                  <i className="fas fa-cloud-upload-alt" />
                </div>
                <div className="MpFiles-drop-text">
                  <strong>
                    {this.t('drop_or_click') || 'Arraste um ZIP ou'} <u>{this.t('choose_file') || 'escolha um arquivo'}</u>
                  </strong>
                  <small>{this.t('file_hint') || 'ZIP contendo composer.json na raiz'}</small>
                </div>
              </div>
            )}
          </div>

          {this.uploading && this.renderProgress()}
        </div>

        <footer className="MpCard-foot">
          <Button
            className="Button Button--primary"
            loading={this.uploading}
            disabled={!this.newFile || !this.newVersion.trim()}
            onclick={() => this.uploadNew()}
          >
            <i className="fas fa-upload" /> {this.t('upload_button') || 'Publicar versão'}
          </Button>
        </footer>
      </section>
    );
  }

  renderVersionsTable() {
    return (
      <section className="MpCard MpFiles-versionsCard">
        <header className="MpCard-head">
          <h3>
            {this.t('all_versions') || 'Versões publicadas'}
            <span className="MpFiles-count">{this.versions.length}</span>
          </h3>
        </header>

        {this.versions.length === 0 ? (
          <div className="MpEmpty" style={{ margin: 0, border: 'none' }}>
            <i className="fas fa-code-branch" />
            <h3>{this.t('no_versions') || 'Nenhuma versão publicada'}</h3>
            <p>{this.t('no_versions_hint') || 'Faça upload do primeiro ZIP acima para começar.'}</p>
          </div>
        ) : (
          <table className="MarketplaceAdmin-table MpFiles-table">
            <thead>
              <tr>
                <th>{this.t('version') || 'Versão'}</th>
                <th>{this.t('released') || 'Lançamento'}</th>
                <th>{this.t('file') || 'Arquivo'}</th>
                <th class="is-wrap">{this.t('changelog') || 'Changelog'}</th>
                <th class="MpFiles-actionsCol"></th>
              </tr>
            </thead>
            <tbody>
              {this.versions.map((v) => (
                <tr key={v.id} className={v.is_current ? 'is-current' : ''}>
                  <td>
                    <span className="MpFiles-version">
                      <code>{v.version}</code>
                      {v.is_current && <span className="MarketplaceBadge MarketplaceBadge--active">{this.t('current') || 'atual'}</span>}
                    </span>
                  </td>
                  <td>
                    {v.released_at
                      ? new Date(v.released_at).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '-'}
                  </td>
                  <td>
                    {v.file_path ? (
                      <span className="MpFiles-fileSize" title={v.original_filename || ''}>
                        <i className="fas fa-file-archive" /> {this.formatSize(v.file_size)}
                      </span>
                    ) : (
                      <span className="MarketplaceBadge MarketplaceBadge--warning">{this.t('no_file') || 'sem arquivo'}</span>
                    )}
                  </td>
                  <td class="is-wrap">
                    {this.editingVersion === v.version ? (
                      <textarea
                        className="FormControl"
                        rows="3"
                        value={this.editingChangelog}
                        oninput={(e: InputEvent) => (this.editingChangelog = (e.target as HTMLTextAreaElement).value)}
                      />
                    ) : v.changelog ? (
                      <span className="MpFiles-changelog-cell" title={v.changelog}>
                        {v.changelog.length > 90 ? v.changelog.substring(0, 90) + '…' : v.changelog}
                      </span>
                    ) : (
                      <span className="MpFiles-empty-cell">—</span>
                    )}
                  </td>
                  <td class="MpFiles-actionsCol">
                    <div className="MpFiles-actions">
                      {this.editingVersion === v.version ? (
                        <>
                          <button
                            type="button"
                            className="MpIconBtn MpIconBtn--success"
                            title={(this.t('save') as unknown as string) || 'Salvar'}
                            onclick={() => this.saveEdit(v)}
                          >
                            <i className="fas fa-check" />
                          </button>
                          <button
                            type="button"
                            className="MpIconBtn"
                            title={(this.t('cancel') as unknown as string) || 'Cancelar'}
                            onclick={() => {
                              this.editingVersion = null;
                            }}
                          >
                            <i className="fas fa-times" />
                          </button>
                        </>
                      ) : (
                        <>
                          {v.file_path && (
                            <>
                              <button
                                type="button"
                                className="MpIconBtn"
                                title={(this.t('download') as unknown as string) || 'Baixar ZIP original'}
                                onclick={() => this.downloadVersion(v, false)}
                              >
                                <i className="fas fa-download" />
                              </button>
                              <button
                                type="button"
                                className="MpIconBtn"
                                title={(this.t('download_obfuscated') as unknown as string) || 'Baixar versão ofuscada (preview do cliente)'}
                                onclick={() => this.downloadVersion(v, true)}
                              >
                                <i className="fas fa-shield-alt" />
                              </button>
                            </>
                          )}
                          {!v.is_current && v.file_path && (
                            <button
                              type="button"
                              className="MpIconBtn"
                              title={(this.t('make_current') as unknown as string) || 'Tornar versão atual'}
                              onclick={() => this.makeCurrent(v)}
                            >
                              <i className="fas fa-star" />
                            </button>
                          )}
                          <button
                            type="button"
                            className="MpIconBtn"
                            title={(this.t('edit') as unknown as string) || 'Editar changelog'}
                            onclick={() => this.startEdit(v)}
                          >
                            <i className="fas fa-pen" />
                          </button>
                          <button
                            type="button"
                            className="MpIconBtn MpIconBtn--danger"
                            title={(this.t('delete') as unknown as string) || 'Excluir versão'}
                            onclick={() => this.deleteVersion(v)}
                          >
                            <i className="fas fa-trash" />
                          </button>
                        </>
                      )}
                    </div>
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
