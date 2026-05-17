import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import PoolDetailView from './PoolDetailView';

declare const m: any;

interface Attrs {
  page: any;
}

type PoolFilter = 'all' | 'low' | 'empty';

/**
 * Página dedicada de controle de estoque dos pools unique_per_buyer.
 * Lista todos os produtos pool com barra de progresso, alertas e
 * drill-in pra gerenciar arquivos de cada um.
 */
export default class PoolView {
  rows: any[] = [];
  loading = true;
  error: string | null = null;
  filter: PoolFilter = 'all';
  search = '';
  managingId: number | null = null;
  private searchTimer: any = null;

  oninit() {
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.pool.' + k, vars);
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    const params = new URLSearchParams();
    params.set('pool', '1');
    if (this.search) params.set('search', this.search);
    try {
      const r = await api('GET', '/marketplace/admin/products?' + params.toString());
      this.rows = r.data ?? [];
    } catch (e: any) {
      this.rows = [];
      this.error = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  filteredRows() {
    return this.rows.filter((p) => {
      const total = Number(p.pool_total ?? 0);
      const avail = Number(p.pool_available ?? 0);
      if (this.filter === 'empty') return total > 0 && avail === 0;
      if (this.filter === 'low') return total > 0 && avail > 0 && avail / total < 0.1;
      return true;
    });
  }

  totals() {
    let totalProducts = this.rows.length;
    let totalAvailable = 0;
    let totalClaimed = 0;
    let lowCount = 0;
    let emptyCount = 0;
    for (const p of this.rows) {
      const t = Number(p.pool_total ?? 0);
      const a = Number(p.pool_available ?? 0);
      const c = Math.max(0, t - a);
      totalAvailable += a;
      totalClaimed += c;
      if (t > 0 && a === 0) emptyCount++;
      else if (t > 0 && a / t < 0.1) lowCount++;
    }
    return { totalProducts, totalAvailable, totalClaimed, lowCount, emptyCount };
  }

  view() {
    if (this.managingId !== null) {
      const product = this.rows.find((p) => p.id === this.managingId);
      return (
        <PoolDetailView
          productId={this.managingId}
          productName={product?.name ?? ''}
          onBack={() => {
            this.managingId = null;
            this.load();
          }}
        />
      );
    }

    const stats = this.totals();
    const rows = this.filteredRows();

    return (
      <>
        <div className="MarketplaceAdmin-header">
          <div>
            <h2>
              <i className="fas fa-ticket-alt" /> {this.t('title') || 'Controle de Pool'}
            </h2>
            <p className="helpText" style={{ margin: '4px 0 0' }}>
              {this.t('subtitle') || 'Gerencie estoque de arquivos únicos por comprador (ingressos, códigos, chaves serial).'}
            </p>
          </div>
          <div className="MarketplaceAdmin-actions">
            <select
              className="FormControl"
              value={this.filter}
              onchange={(e: Event) => {
                this.filter = (e.target as HTMLSelectElement).value as PoolFilter;
                m.redraw();
              }}
            >
              <option value="all">{this.t('filter_all') || 'Todos'}</option>
              <option value="low">{this.t('filter_low') || 'Estoque baixo'}</option>
              <option value="empty">{this.t('filter_empty') || 'Esgotados'}</option>
            </select>
            <input
              className="FormControl"
              placeholder={(this.t('search_placeholder') as unknown as string) || 'Buscar produto...'}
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
        </div>

        {/* Cards de overview no topo */}
        <div className="MpAdmin-poolOverview">
          <div className="MpAdmin-poolOverviewCard">
            <span className="label">{this.t('overview_products') || 'Produtos com pool'}</span>
            <strong>{stats.totalProducts}</strong>
          </div>
          <div className="MpAdmin-poolOverviewCard">
            <span className="label">{this.t('overview_available') || 'Disponíveis'}</span>
            <strong style={{ color: 'var(--mp-success)' }}>{stats.totalAvailable}</strong>
          </div>
          <div className="MpAdmin-poolOverviewCard">
            <span className="label">{this.t('overview_claimed') || 'Entregues'}</span>
            <strong>{stats.totalClaimed}</strong>
          </div>
          <div className={'MpAdmin-poolOverviewCard ' + (stats.lowCount > 0 ? 'is-warning' : '')}>
            <span className="label">{this.t('overview_low') || 'Estoque baixo'}</span>
            <strong style={{ color: stats.lowCount > 0 ? 'var(--mp-warning)' : 'var(--mp-text)' }}>{stats.lowCount}</strong>
          </div>
          <div className={'MpAdmin-poolOverviewCard ' + (stats.emptyCount > 0 ? 'is-danger' : '')}>
            <span className="label">{this.t('overview_empty') || 'Esgotados'}</span>
            <strong style={{ color: stats.emptyCount > 0 ? 'var(--mp-danger)' : 'var(--mp-text)' }}>{stats.emptyCount}</strong>
          </div>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.error ? (
          <EmptyState
            icon="fa-exclamation-triangle"
            title={(this.t('load_error_title') as unknown as string) || 'Falha ao carregar'}
            description={(this.t('load_error_hint') as unknown as string) || 'Não foi possível buscar os produtos com pool.'}
            cta={{
              label: (this.t('retry') as unknown as string) || 'Tentar novamente',
              icon: 'fa-sync-alt',
              onclick: () => this.load(),
            }}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="fa-ticket-alt"
            title={(this.t('empty_title') as unknown as string) || 'Nenhum pool por aqui'}
            description={
              (this.t('empty_hint') as unknown as string) ||
              'Crie um produto digital, ative o toggle "1 arquivo por comprador" e suba os arquivos do pool.'
            }
          />
        ) : (
          <table className="MarketplaceAdmin-table MpAdmin-poolListTable">
            <thead>
              <tr>
                <th>{this.t('col_product') || 'Produto'}</th>
                <th>{this.t('col_stock') || 'Estoque'}</th>
                <th style={{ width: '32%' }}>{this.t('col_progress') || 'Progresso'}</th>
                <th>{this.t('col_status') || 'Status'}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>{rows.map((p) => this.renderRow(p))}</tbody>
          </table>
        )}
      </>
    );
  }

  renderRow(p: any) {
    const total = Number(p.pool_total ?? 0);
    const avail = Number(p.pool_available ?? 0);
    const claimed = Math.max(0, total - avail);
    const ratio = total > 0 ? claimed / total : 0;
    const empty = total > 0 && avail === 0;
    const low = total > 0 && !empty && avail / total < 0.1;

    let statusBadge;
    if (total === 0) {
      statusBadge = <span className="MarketplaceBadge MarketplaceBadge--disabled">{this.t('status_no_files') || 'Sem arquivos'}</span>;
    } else if (empty) {
      statusBadge = (
        <span className="MarketplaceBadge MarketplaceBadge--failed">
          <i className="fas fa-exclamation-circle" /> {this.t('status_empty') || 'Esgotado'}
        </span>
      );
    } else if (low) {
      statusBadge = (
        <span className="MarketplaceBadge MarketplaceBadge--past_due">
          <i className="fas fa-exclamation-triangle" /> {this.t('status_low') || 'Estoque baixo'}
        </span>
      );
    } else {
      statusBadge = (
        <span className="MarketplaceBadge MarketplaceBadge--paid">
          <i className="fas fa-check-circle" /> {this.t('status_ok') || 'OK'}
        </span>
      );
    }

    return (
      <tr key={p.id} className={'MpAdmin-poolRow ' + (empty ? 'is-empty' : low ? 'is-low' : '')}>
        <td>
          <div className="MpAdmin-poolRowProduct">
            {p.image ? (
              <img src={`/assets/marketplace/${p.image}`} alt="" />
            ) : (
              <span className="MpAdmin-poolRowProduct-placeholder">
                <i className="fas fa-image" />
              </span>
            )}
            <div>
              <strong>{p.name}</strong>
              {p.package_name && (
                <small>
                  <code>{p.package_name}</code>
                </small>
              )}
            </div>
          </div>
        </td>
        <td>
          <span className="MpAdmin-poolStockNum">
            <strong>{avail}</strong>
            <small> / {total}</small>
          </span>
        </td>
        <td>
          <div className="MpAdmin-poolProgress">
            <div className={'bar ' + (empty ? 'is-full' : low ? 'is-warn' : '')} style={{ width: `${Math.round(ratio * 100)}%` }} />
          </div>
          <small style={{ color: 'var(--mp-muted)', fontSize: 11 }}>
            {claimed} {this.t('progress_claimed') || 'entregues'} · {avail} {this.t('progress_left') || 'restantes'}
          </small>
        </td>
        <td>{statusBadge}</td>
        <td>
          <Button
            className="Button Button--primary"
            icon="fas fa-cog"
            onclick={() => {
              this.managingId = p.id;
            }}
          >
            {this.t('manage') || 'Gerenciar'}
          </Button>
        </td>
      </tr>
    );
  }
}
