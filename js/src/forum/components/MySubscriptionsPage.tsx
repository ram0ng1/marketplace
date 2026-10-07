import app from 'flarum/forum/app';
import { confirmAsync } from '../../common/components/confirmAsync';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoney } from '../../common/utils/currency';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

type Sub = {
  id: number;
  product_id: number;
  product_name: string;
  product_image?: string | null;
  product_type?: 'physical' | 'digital' | 'service';
  package_name?: string | null;
  billing_cycle?: 'one_time' | 'monthly' | 'yearly';
  price: number;
  status: string;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
  started_at: string | null;
  ended_at: string | null;
  license_key: string | null;
  license_revoked_at: string | null;
  can_regenerate: boolean;
  is_one_time?: boolean;
  order_id?: number | null;
};

export default class MySubscriptionsPage extends Page {
  subs: Sub[] = [];
  loading = true;
  search = '';
  filter: 'all' | 'active' | 'cancelled' = 'all';
  // ID da sub que está sendo reativada (pra mostrar spinner no botão).
  reactivating: number | null = null;
  private _loadStarted = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpSubs-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.subscriptions.title')));
    if (!loginGuard()) return;
    // Marca ANTES de carregar: sem isso o gate de `view()` dispara um 2º
    // load idêntico no 1º render (dois requests para a mesma tela). O gate
    // continua servindo ao caso que ele existe para: usuário que loga no
    // modal e precisa carregar a página depois.
    this._loadStarted = true;
    this.load();
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await apiPreload('subscriptions', '/marketplace/my/subscriptions');
      this.subs = r.data ?? [];
    } catch {
      this.subs = [];
    }
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.subscriptions.' + k, vars);
  }

  async regenerateLicense(sub: Sub) {
    const ok = await confirmAsync({
      title: (this.t('regenerate_title') as unknown as string) || 'Gerar nova licença',
      message: this.t('regenerate_confirm') as unknown as string,
      confirmLabel: (this.t('regenerate_action') as unknown as string) || 'Gerar nova',
    });
    if (!ok) return;
    try {
      const r = await api('POST', `/marketplace/licenses/subscription/${sub.id}/regenerate`);
      sub.license_key = r.data.license_key;
      sub.license_revoked_at = null;
      sub.can_regenerate = false;
      app.alerts.show({ type: 'success' }, this.t('regenerated'));
    } catch (e: any) {
      const code = e?.response?.error ?? 'regenerate_error';
      app.alerts.show({ type: 'error' }, this.t(code));
    }
    m.redraw();
  }

  async reactivate(sub: Sub) {
    if (this.reactivating !== null) return;
    const ok = await confirmAsync({
      title: (this.t('reactivate_title') as unknown as string) || 'Reativar assinatura',
      message: (this.t('confirm_reactivate') as unknown as string) || 'Reativar a assinatura? Ela volta a renovar normalmente no fim do ciclo atual.',
      confirmLabel: (this.t('reactivate_action') as unknown as string) || 'Reativar',
    });
    if (!ok) return;
    this.reactivating = sub.id;
    m.redraw();
    try {
      const r = await api('POST', `/marketplace/my/subscriptions/${sub.id}/reactivate`);
      Object.assign(sub, r.data);
      sub.cancel_at_period_end = false;
      app.alerts.show({ type: 'success' }, this.t('reactivated') || 'Assinatura reativada');
    } catch (e: any) {
      const code = e?.response?.error ?? 'reactivate_error';
      app.alerts.show({ type: 'error' }, this.t(code) || this.t('reactivate_error') || 'Não foi possível reativar');
    } finally {
      this.reactivating = null;
      m.redraw();
    }
  }

  async cancel(sub: Sub, immediate = false) {
    const key = immediate ? 'confirm_cancel_immediate' : 'confirm_cancel';
    const ok = await confirmAsync({
      title: (this.t(immediate ? 'cancel_immediate_title' : 'cancel_title') as unknown as string) || 'Cancelar assinatura',
      message: this.t(key) as unknown as string,
      confirmLabel: (this.t('cancel_action') as unknown as string) || 'Cancelar',
      danger: immediate,
    });
    if (!ok) return;
    try {
      const r = await api('DELETE', `/marketplace/my/subscriptions/${sub.id}`, { immediate });
      Object.assign(sub, r.data);
      app.alerts.show({ type: 'success' }, this.t('cancelled'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('cancel_error'));
    }
    m.redraw();
  }

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  iconFor(s: Sub): string {
    if (s.product_type === 'service') return 'fas fa-concierge-bell';
    if (s.package_name) return 'fab fa-php';
    return 'fas fa-sync-alt';
  }

  formatDate(iso: string | null | undefined): string {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    });
  }

  filtered(): Sub[] {
    let list = this.subs;
    if (this.filter === 'active') {
      list = list.filter((s) => ['active', 'trialing', 'past_due'].includes(s.status));
    } else if (this.filter === 'cancelled') {
      list = list.filter((s) => !['active', 'trialing', 'past_due'].includes(s.status));
    }
    const q = this.search.trim().toLowerCase();
    if (q) {
      list = list.filter((s) => s.product_name.toLowerCase().includes(q) || (s.package_name ?? '').toLowerCase().includes(q));
    }
    return list;
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filtered();
    const activeCount = this.subs.filter((s) => ['active', 'trialing', 'past_due'].includes(s.status)).length;

    return (
      <div className="MpSubs">
        {MpNavHelper()}
        <header className="MpSubs-header">
          <div className="MpSubs-headerTitle">
            <h1>{this.t('title')}</h1>
            <span className="MpSubs-count">
              {activeCount} {this.t('active_count') || 'ativas'}
            </span>
          </div>
        </header>

        <section className="MpSubs-section">
          <div className="MpSubs-toolbar">
            <div className="MpSubs-searchWrap">
              <i className="fas fa-search" />
              <input
                type="text"
                placeholder={(this.t('search_placeholder') as unknown as string) || 'Buscar assinaturas...'}
                value={this.search}
                oninput={(e: InputEvent) => {
                  this.search = (e.target as HTMLInputElement).value;
                  m.redraw();
                }}
              />
            </div>
            <div className="MpSubs-filters">
              {[
                { k: 'all', label: this.t('filter_all') || 'Todas' },
                { k: 'active', label: this.t('filter_active') || 'Ativas' },
                { k: 'cancelled', label: this.t('filter_cancelled') || 'Canceladas' },
              ].map((f) => (
                <button
                  type="button"
                  key={f.k}
                  className={`MpSubs-filter ${this.filter === f.k ? 'is-active' : ''}`}
                  onclick={() => {
                    this.filter = f.k as any;
                    m.redraw();
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary MpSubs-shopBtn">
              <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
            </a>
          </div>

          {this.loading ? (
            this.renderSkeleton()
          ) : list.length === 0 ? (
            this.renderEmpty()
          ) : (
            <div className="MpSubs-grid">{list.map((s) => this.renderCard(s))}</div>
          )}
        </section>
      </div>
    );
  }

  renderCard(s: Sub) {
    const color = this.colorFor(s.product_name);
    const active = ['active', 'trialing', 'past_due'].includes(s.status);
    const revoked = !!s.license_revoked_at;
    const endDate = this.formatDate(s.current_period_end);

    return (
      <div className="MpSubs-card" key={s.id}>
        <div className="MpSubs-cardHead">
          <div className="MpSubs-cardIcon" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}>
            {s.product_image ? <img {...mpImage(s.product_image)} alt="" loading="lazy" /> : <i className={this.iconFor(s)} />}
          </div>
          <div className="MpSubs-cardMain">
            <h3 className="MpSubs-cardTitle">{s.product_name}</h3>
            <div className="MpSubs-cardChips">
              <span className={`MpChip MpSubs-statusChip MpSubs-statusChip--${this.statusClass(s.status)}`}>
                <span className="dot" />
                {this.t('status_' + s.status) || s.status}
              </span>
              {s.billing_cycle === 'monthly' && (
                <span className="MpChip MpChip--sub">
                  <i className="fas fa-sync-alt" /> {this.t('per_month_chip') || 'Mensal'}
                </span>
              )}
              {s.billing_cycle === 'yearly' && (
                <span className="MpChip MpChip--sub">
                  <i className="fas fa-sync-alt" /> {this.t('per_year_chip') || 'Anual'}
                </span>
              )}
              {s.is_one_time && (
                <span className="MpChip MpChip--ot">
                  <i className="fas fa-infinity" /> {this.t('lifetime') || 'Acesso vitalício'}
                </span>
              )}
              {s.package_name && (
                <span className="MpChip MpChip--ot">
                  {/* eslint-disable-next-line i18n/no-hardcoded-text -- "Composer" é nome de produto */}
                  <i className="fab fa-php" /> Composer
                </span>
              )}
              {s.product_type === 'service' && (
                <span className="MpChip MpChip--ot">
                  <i className="fas fa-concierge-bell" /> {this.t('type_service') || 'Serviço'}
                </span>
              )}
            </div>
          </div>
          <div className="MpSubs-cardPrice">
            {formatMoney(s.price)}
            {!s.is_one_time && <small>/{s.billing_cycle === 'yearly' ? this.t('per_year') : this.t('per_month')}</small>}
          </div>
        </div>

        {revoked && s.can_regenerate && s.product_type !== 'service' && (
          <div className="MpSubs-revokeBox">
            <div className="MpSubs-revokeBox-text">
              <i className="fas fa-exclamation-triangle" />
              <span>{this.t('license_revoked_notice')}</span>
            </div>
            <button type="button" className="MpBtn MpBtn--primary MpBtn--small" onclick={() => this.regenerateLicense(s)}>
              <i className="fas fa-sync-alt" /> {this.t('regenerate')}
            </button>
          </div>
        )}

        <div className="MpSubs-cardFoot">
          <div className="MpSubs-cardFoot-info">
            {s.is_one_time ? (
              // One-time encerrado (cancelled/refunded/revoked): mostra a
              // data de encerramento igual às assinaturas recurring.
              !active && this.formatDate(s.ended_at) ? (
                <span>
                  <i className="fas fa-ban" /> {this.t('ended_on', { date: this.formatDate(s.ended_at) }) || this.formatDate(s.ended_at)}
                </span>
              ) : (
                <span>
                  <i className="fas fa-infinity" /> {this.t('lifetime_hint') || 'Acesso vitalício - sem renovação'}
                </span>
              )
            ) : (
              <>
                {s.cancel_at_period_end && endDate && (
                  <span>
                    <i className="fas fa-clock" /> {this.t('ends_on', { date: endDate })}
                  </span>
                )}
                {!s.cancel_at_period_end && active && endDate && (
                  <span>
                    <i className="fas fa-sync-alt" /> {this.t('renews_on', { date: endDate })}
                  </span>
                )}
                {!active && endDate && (
                  <span>
                    <i className="fas fa-ban" /> {this.t('ended_on', { date: endDate }) || endDate}
                  </span>
                )}
              </>
            )}
          </div>
          {/* Botões de cancelar/reativar não fazem sentido em one-time. */}
          {!s.is_one_time && active && !s.cancel_at_period_end && (
            <button type="button" className="MpBtn MpBtn--ghost MpBtn--small" onclick={() => this.cancel(s, false)}>
              <i className="fas fa-times" /> {this.t('cancel_at_period_end')}
            </button>
          )}
          {!s.is_one_time && active && s.cancel_at_period_end && (
            <button
              type="button"
              className="MpBtn MpBtn--primary MpBtn--small"
              disabled={this.reactivating === s.id}
              onclick={() => this.reactivate(s)}
            >
              <i className={this.reactivating === s.id ? 'fas fa-circle-notch fa-spin' : 'fas fa-redo'} /> {this.t('reactivate') || 'Reativar'}
            </button>
          )}
          {/* One-time: link pra página do pedido onde o cliente vê o status detalhado */}
          {s.is_one_time && s.order_id && (
            <a href={app.route('marketplace.order.detail', { id: s.order_id })} config={m.route.link} className="MpBtn MpBtn--ghost MpBtn--small">
              <i className="fas fa-receipt" /> {this.t('view_order') || 'Ver pedido'}
            </a>
          )}
        </div>
      </div>
    );
  }

  renderEmpty() {
    return (
      <div className="MpSubs-empty">
        <i className="fas fa-sync-alt" />
        <p>{this.t('empty')}</p>
        <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
          <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
        </a>
      </div>
    );
  }

  /** Espelha o .MpSubs-card real: head (ícone + título/chips + preço) + rodapé. */
  renderSkeleton() {
    return (
      <div className="MpSubs-grid MpSkel-mirror" aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={String(i)} className="MpSubs-card">
            <div className="MpSubs-cardHead">
              <div className="MpSkel MpSkel--cardIcon" />
              <div className="MpSubs-cardMain">
                <div className="MpSkel MpSkel--line MpSkel--w-70" />
                <div className="MpSkel-chips">
                  <div className="MpSkel MpSkel--chip MpSkel--chip-md" />
                  <div className="MpSkel MpSkel--chip MpSkel--chip-sm" />
                </div>
              </div>
              <div className="MpSubs-cardPrice">
                <div className="MpSkel MpSkel--amount" />
              </div>
            </div>
            <div className="MpSubs-cardFoot">
              <div className="MpSkel MpSkel--line MpSkel--tx-md" />
              <div className="MpSkel MpSkel--cta MpSkel--tx-md" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  statusClass(s: string): string {
    switch (s) {
      case 'active':
      case 'trialing':
        return 'paid';
      case 'past_due':
      case 'unpaid':
      case 'incomplete':
        return 'pending';
      default:
        return 'cancelled';
    }
  }
}
