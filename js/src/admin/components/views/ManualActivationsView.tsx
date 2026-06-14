import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import { api } from '../../../common/utils/api';
import { formatMoney } from '../../../common/utils/currency';

declare const m: any;

export default class ManualActivationsView {
  rows: any[] = [];
  counts = { pending: 0, activated: 0 };
  loading = true;
  search = '';
  status: 'pending' | 'activated' | 'all' = 'pending';
  private searchTimer: any = null;

  oninit() {
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    const p = new URLSearchParams();
    p.set('status', this.status);
    if (this.search) p.set('search', this.search);
    try {
      const r = await api('GET', '/marketplace/admin/manual-activations?' + p.toString());
      this.rows = r.data ?? [];
      this.counts = r.counts ?? { pending: 0, activated: 0 };
    } catch {
      this.rows = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.' + k, vars);
  }

  formatAge(hours: number | null): string {
    if (hours == null) return '-';
    if (hours < 1) return (this.t('manual_activations.age_now') as unknown as string) || 'agora';
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    return `${days}d`;
  }

  ageClass(hours: number | null): string {
    if (hours == null) return '';
    if (hours >= 48) return 'is-stale';
    if (hours >= 24) return 'is-warn';
    return '';
  }

  view() {
    const base = app.route('extension', { id: 'ramon-marketplace' });
    const baseAbs = app.forum.attribute('baseUrl') + '/admin' + base;

    return (
      <div className="MpManualAct">
        <div className="MarketplaceAdmin-header">
          <h2>
            <i className="fas fa-bolt" style={{ color: 'var(--primary-color)', marginRight: 8 }} />
            {this.t('manual_activations.title') || 'Ativações manuais'}
          </h2>
          <p className="helpText" style={{ margin: 0 }}>
            {this.t('manual_activations.subtitle') || 'Pedidos pagos com serviços que aguardam ativação manual.'}
          </p>
        </div>

        <div className="MpManualAct-tabs">
          <button
            type="button"
            className={`MpManualAct-tab ${this.status === 'pending' ? 'is-active' : ''}`}
            onclick={() => {
              if (this.status !== 'pending') {
                this.status = 'pending';
                this.load();
              }
            }}
          >
            <i className="fas fa-clock" />
            <span>{this.t('manual_activations.tab_pending') || 'Pendentes'}</span>
            {this.counts.pending > 0 && <span className="MpManualAct-badge">{this.counts.pending}</span>}
          </button>
          <button
            type="button"
            className={`MpManualAct-tab ${this.status === 'activated' ? 'is-active' : ''}`}
            onclick={() => {
              if (this.status !== 'activated') {
                this.status = 'activated';
                this.load();
              }
            }}
          >
            <i className="fas fa-check-circle" />
            <span>{this.t('manual_activations.tab_activated') || 'Ativados'}</span>
            {this.counts.activated > 0 && <span className="MpManualAct-badge MpManualAct-badge--muted">{this.counts.activated}</span>}
          </button>
          <button
            type="button"
            className={`MpManualAct-tab ${this.status === 'all' ? 'is-active' : ''}`}
            onclick={() => {
              if (this.status !== 'all') {
                this.status = 'all';
                this.load();
              }
            }}
          >
            <i className="fas fa-list" />
            <span>{this.t('manual_activations.tab_all') || 'Todos'}</span>
          </button>

          <input
            className="FormControl MpManualAct-search"
            placeholder={(this.t('manual_activations.search') as unknown as string) || 'Buscar por referência, cliente ou e-mail...'}
            value={this.search}
            oninput={(e: InputEvent) => {
              this.search = (e.target as HTMLInputElement).value;
              clearTimeout(this.searchTimer);
              this.searchTimer = setTimeout(() => this.load(), 250);
            }}
            onkeydown={(e: KeyboardEvent) => {
              if (e.key === 'Enter') {
                clearTimeout(this.searchTimer);
                this.load();
              }
            }}
          />
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.rows.length === 0 ? (
          <div className="MpManualAct-empty">
            <i className="fas fa-bolt" />
            <p>
              {this.status === 'pending'
                ? this.t('manual_activations.empty_pending') || 'Nenhuma ativação pendente. Tudo em dia! 🎉'
                : this.t('manual_activations.empty_generic') || 'Nenhum pedido encontrado nesta categoria.'}
            </p>
          </div>
        ) : (
          <table className="MarketplaceAdmin-table MpManualAct-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{this.t('manual_activations.col_reference') || 'Referência'}</th>
                <th>{this.t('manual_activations.col_customer') || 'Cliente'}</th>
                <th>{this.t('manual_activations.col_total') || 'Total'}</th>
                <th>{this.t('manual_activations.col_age') || 'Aguardando há'}</th>
                <th>{this.t('manual_activations.col_status') || 'Status'}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.rows.map((r) => {
                const a = r.activation;
                const isActivated = a?.status === 'activated';
                return (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td>
                      <strong>{r.reference}</strong>
                    </td>
                    <td>
                      <div>{r.customer || '-'}</div>
                      {r.email && <small style={{ color: 'var(--mp-muted)' }}>{r.email}</small>}
                    </td>
                    <td>{formatMoney(r.total)}</td>
                    <td>
                      {isActivated ? (
                        <span style={{ color: 'var(--mp-muted)' }}>—</span>
                      ) : (
                        <span className={`MpManualAct-age ${this.ageClass(a?.age_hours)}`}>
                          <i className="far fa-clock" /> {this.formatAge(a?.age_hours)}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`MpManualAct-status MpManualAct-status--${isActivated ? 'activated' : 'pending'}`}>
                        <span className="MpManualAct-status-dot" />
                        {isActivated
                          ? this.t('manual_activations.status_activated') || 'Ativado'
                          : this.t('manual_activations.status_pending') || 'Aguardando'}
                      </span>
                    </td>
                    <td>
                      <a
                        className="Button Button--primary Button--small"
                        href={baseAbs + '?tab=orders&order=' + r.id}
                        onclick={(e: MouseEvent) => {
                          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                          e.preventDefault();
                          m.route.set(base + '?tab=orders&order=' + r.id);
                        }}
                      >
                        <i className="fas fa-bolt" />{' '}
                        {isActivated ? this.t('manual_activations.action_view') || 'Ver' : this.t('manual_activations.action_activate') || 'Ativar'}
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    );
  }
}
