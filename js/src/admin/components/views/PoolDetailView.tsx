import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';

declare const m: any;

interface Attrs {
  productId: number;
  productName: string;
  onBack: () => void;
}

/**
 * Gerencia o pool de assets de um único produto unique_per_buyer.
 * - Stats no topo (disponíveis / entregues / total)
 * - Dropzone multi-arquivo
 * - Lista com filtro (todos / disponíveis / entregues)
 * - Delete individual (só não-claimed)
 *
 * Reusa as rotas /admin/products/:id/assets que já existiam.
 */
export default class PoolDetailView {
  attrs!: Attrs;
  pool: { available: number; claimed: number; total: number; assets: any[] } | null = null;
  loading = true;
  uploading = false;
  pendingFiles: File[] = [];
  filter: 'all' | 'available' | 'claimed' = 'all';
  search = '';
  dragOver = false;

  oninit(vnode: any) {
    this.attrs = vnode.attrs;
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.pool.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await api('GET', `/marketplace/admin/products/${this.attrs.productId}/assets`);
      this.pool = r.data;
    } catch (e) {
      this.pool = { available: 0, claimed: 0, total: 0, assets: [] };
    }
    this.loading = false;
    m.redraw();
  }

  async upload() {
    if (this.pendingFiles.length === 0 || this.uploading) return;
    this.uploading = true;
    m.redraw();
    try {
      const fd = new FormData();
      for (const f of this.pendingFiles) fd.append('files[]', f);
      const res = await fetch(app.forum.attribute('apiUrl') + `/marketplace/admin/products/${this.attrs.productId}/assets`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': app.session.csrfToken },
        body: fd,
      });
      if (!res.ok) throw new Error('upload_failed');
      this.pendingFiles = [];
      await this.load();
      app.alerts.show({ type: 'success' }, this.t('uploaded') || 'Arquivos enviados pro pool');
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('upload_error') || 'Falha no upload');
    } finally {
      this.uploading = false;
      m.redraw();
    }
  }

  async deleteAsset(asset: any) {
    if (asset.claimed) return;
    if (!confirm((this.t('delete_confirm') as unknown as string) || 'Remover este arquivo do pool? Só funciona se ainda não foi entregue.')) return;
    try {
      await api('DELETE', `/marketplace/admin/products/${this.attrs.productId}/assets/${asset.id}`);
      await this.load();
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, e?.response?.error ?? 'error');
    }
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }

  filteredAssets() {
    if (!this.pool) return [];
    let list = this.pool.assets;
    if (this.filter === 'available') list = list.filter((a) => !a.claimed);
    if (this.filter === 'claimed') list = list.filter((a) => a.claimed);
    if (this.search.trim()) {
      const q = this.search.toLowerCase();
      list = list.filter((a) => (a.filename || '').toLowerCase().includes(q));
    }
    return list;
  }

  view() {
    const pool = this.pool;
    const list = this.filteredAssets();

    return (
      <>
        <div className="MarketplaceAdmin-header">
          <div>
            <button type="button" className="Button Button--text MpAdmin-poolBackBtn" onclick={() => this.attrs.onBack()}>
              <i className="fas fa-arrow-left" /> {this.t('back') || 'Voltar'}
            </button>
            <h2 style={{ marginTop: 6 }}>
              <i className="fas fa-ticket-alt" /> {this.attrs.productName}
            </h2>
          </div>
        </div>

        {/* Stats */}
        <div className="MpAdmin-poolStats" style={{ marginBottom: 16 }}>
          <span>
            <strong>{pool?.available ?? '–'}</strong> {this.t('stat_available') || 'disponíveis'}
          </span>
          <span>
            <strong>{pool?.claimed ?? '–'}</strong> {this.t('stat_claimed') || 'entregues'}
          </span>
          <span>
            <strong>{pool?.total ?? '–'}</strong> {this.t('stat_total') || 'total'}
          </span>
        </div>

        {/* Uploader */}
        <div
          className={'MarketplaceDropzone ' + (this.dragOver ? 'dragover' : '')}
          ondragover={(e: DragEvent) => {
            e.preventDefault();
            this.dragOver = true;
          }}
          ondragleave={() => (this.dragOver = false)}
          ondrop={(e: DragEvent) => {
            e.preventDefault();
            this.dragOver = false;
            const fl = e.dataTransfer?.files;
            if (fl) this.pendingFiles = Array.from(fl);
          }}
        >
          <input
            type="file"
            multiple
            onchange={(e: Event) => {
              const fl = (e.target as HTMLInputElement).files;
              this.pendingFiles = fl ? Array.from(fl) : [];
            }}
          />
          <i className="fas fa-layer-group MarketplaceDropzone-icon" />
          <div className="MarketplaceDropzone-title">{this.t('drop_or_click') || 'Solte ou clique pra adicionar arquivos ao pool'}</div>
          <div className="MarketplaceDropzone-hint">
            {this.t('dropzone_hint') || 'Cada arquivo será entregue uma única vez. Ex: 100 PDFs com QR único.'}
          </div>
        </div>

        {this.pendingFiles.length > 0 && (
          <div className="MpAdmin-poolPending">
            <span>
              <strong>{this.pendingFiles.length}</strong> {this.t('files_selected') || 'arquivo(s) prontos pra envio'}
              <small style={{ marginLeft: 8, color: 'var(--mp-muted)' }}>
                {this.formatSize(this.pendingFiles.reduce((sum, f) => sum + f.size, 0))}
              </small>
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                className="Button"
                onclick={() => {
                  this.pendingFiles = [];
                }}
                disabled={this.uploading}
              >
                {this.t('clear') || 'Limpar'}
              </Button>
              <Button className="Button Button--primary" loading={this.uploading} onclick={() => this.upload()}>
                <i className="fas fa-upload" /> {this.t('upload') || 'Enviar pro pool'}
              </Button>
            </div>
          </div>
        )}

        {/* Filtros */}
        <div className="MpAdmin-poolFilters">
          <div className="MpAdmin-poolFilterTabs">
            {(['all', 'available', 'claimed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={'MpAdmin-poolFilterTab ' + (this.filter === f ? 'active' : '')}
                onclick={() => {
                  this.filter = f;
                }}
              >
                {f === 'all' ? this.t('filter_all') || 'Todos' : null}
                {f === 'available' ? this.t('filter_available') || 'Disponíveis' : null}
                {f === 'claimed' ? this.t('filter_claimed') || 'Entregues' : null}
                {pool && (
                  <span className="MpAdmin-poolFilterCount">
                    {f === 'all' ? pool.total : null}
                    {f === 'available' ? pool.available : null}
                    {f === 'claimed' ? pool.claimed : null}
                  </span>
                )}
              </button>
            ))}
          </div>
          <input
            className="FormControl MpAdmin-poolSearch"
            placeholder={(this.t('search_files') as unknown as string) || 'Buscar arquivo...'}
            value={this.search}
            oninput={(e: InputEvent) => (this.search = (e.target as HTMLInputElement).value)}
          />
        </div>

        {/* Lista */}
        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : list.length === 0 ? (
          <EmptyState
            icon="fa-folder-open"
            title={(this.t('empty_files_title') as unknown as string) || 'Nada por aqui'}
            description={
              pool && pool.total === 0
                ? ((this.t('empty_files_hint_new') as unknown as string) || 'Suba arquivos no uploader acima pra começar.')
                : ((this.t('empty_files_hint_filter') as unknown as string) || 'Nenhum arquivo bate com o filtro atual.')
            }
          />
        ) : (
          <table className="MarketplaceAdmin-table MpAdmin-poolTable">
            <thead>
              <tr>
                <th>{this.t('col_filename') || 'Arquivo'}</th>
                <th>{this.t('col_size') || 'Tamanho'}</th>
                <th>{this.t('col_status') || 'Status'}</th>
                <th>{this.t('col_claimed_at') || 'Entregue em'}</th>
                <th>{this.t('col_order') || 'Pedido'}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id}>
                  <td>
                    <i className="fas fa-file" style={{ color: 'var(--mp-muted)', marginRight: 6 }} />
                    {a.filename}
                  </td>
                  <td>{this.formatSize(a.file_size || 0)}</td>
                  <td>
                    {a.claimed ? (
                      <span className="MpAdmin-pill MpAdmin-pill--claimed">{this.t('claimed') || 'Entregue'}</span>
                    ) : (
                      <span className="MpAdmin-pill MpAdmin-pill--available">{this.t('available') || 'Disponível'}</span>
                    )}
                  </td>
                  <td>
                    {a.claimed_at ? <small>{new Date(a.claimed_at).toLocaleString()}</small> : <small style={{ color: 'var(--mp-muted)' }}>—</small>}
                  </td>
                  <td>
                    {a.order_id ? (
                      <a
                        href={
                          app.forum.attribute('baseUrl') +
                          '/admin' +
                          app.route('extension', { id: 'ramon-marketplace' }) +
                          '?tab=orders&order=' +
                          a.order_id
                        }
                        onclick={(e: MouseEvent) => {
                          // Click normal: navega no SPA (sem reload). Middle-click
                          // / Ctrl+click: browser usa o href absoluto e abre numa
                          // nova aba do admin corretamente.
                          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                          e.preventDefault();
                          m.route.set(app.route('extension', { id: 'ramon-marketplace' }) + '?tab=orders&order=' + a.order_id);
                        }}
                      >
                        <code>#{a.order_id}</code>
                      </a>
                    ) : (
                      <small style={{ color: 'var(--mp-muted)' }}>—</small>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {!a.claimed && (
                      <button
                        type="button"
                        className="Button Button--icon Button--danger"
                        title={(this.t('delete') as unknown as string) || 'Remover do pool'}
                        onclick={() => this.deleteAsset(a)}
                      >
                        <i className="fas fa-trash" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    );
  }
}
