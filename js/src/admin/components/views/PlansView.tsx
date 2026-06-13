import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';
import { formatMoney } from '../../../common/utils/currency';
import PlanFormModal from '../PlanFormModal';

declare const m: any;

interface Attrs {
  page: any;
}

/**
 * Aba "Planos" (tiers). Um plano é um produto que concede um grupo do Flarum
 * e/ou dispara um webhook externo. Esta tela lista só esses produtos e abre o
 * PlanFormModal (modal próprio e enxuto) para criar/editar. Defina preço e ciclo
 * (mensal/anual/único) e vários produtos-plano = vários níveis.
 */
export default class PlansView {
  attrs!: Attrs;
  plans: any[] = [];
  groups: Record<number, string> = {};
  loading = true;
  error: string | null = null;

  oninit(vnode: any) {
    this.attrs = vnode.attrs;
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.plans.' + k, vars);
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();
    try {
      const p = await api('GET', '/marketplace/admin/plans');
      this.plans = p.data ?? [];
      await this.loadGroups();
    } catch (e: any) {
      this.plans = [];
      this.error = e?.response?.error || 'load_failed';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async loadGroups() {
    try {
      const groups = (await app.store.find('groups')) as unknown as any[];
      this.groups = {};
      (groups || []).forEach((g: any) => {
        this.groups[Number(g.id())] = g.nameSingular();
      });
    } catch {
      this.groups = {};
    }
  }

  openForm(plan: any | null) {
    app.modal.show(PlanFormModal as any, {
      plan,
      onSaved: () => this.load(),
    });
  }

  /** Desativar/ativar sem remover: o plano some da loja mas continua no banco. */
  async toggleActive(p: any) {
    try {
      await api('PATCH', `/marketplace/admin/products/${p.id}`, { active: !p.active });
      p.active = !p.active;
      app.alerts.show(
        { type: 'success' },
        (this.t(p.active ? 'activated' : 'deactivated') as unknown as string) || (p.active ? 'Plano ativado.' : 'Plano desativado.')
      );
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, (this.t('toggle_error') as unknown as string) || 'Falha ao alterar o plano.');
    }
  }

  /** Apagar de verdade (hard-delete). Sem compras: some do banco. Com compras:
   *  o backend arquiva no lugar (FK RESTRICT) e avisamos o admin. */
  async removeHard(p: any) {
    const ok = await confirmAsync({
      title: (this.t('confirm_delete_title') as unknown as string) || 'Apagar plano',
      message: (this.t('confirm_delete_hard') as unknown as string) || 'Apagar este plano do banco de dados? Esta ação não pode ser desfeita.',
      confirmLabel: (this.t('delete_hard') as unknown as string) || 'Apagar',
      danger: true,
    });
    if (!ok) return;
    try {
      const r = await api('DELETE', `/marketplace/admin/products/${p.id}?hard=1`);
      if (r?.data?.hard_deleted) {
        app.alerts.show({ type: 'success' }, (this.t('deleted') as unknown as string) || 'Plano apagado.');
      } else {
        // Tinha compras/assinaturas: foi arquivado em vez de apagado.
        app.alerts.show(
          { type: 'warning' },
          (this.t('archived_instead') as unknown as string) ||
            'O plano tinha compras, então foi desativado (não pode ser apagado sem perder o histórico).'
        );
      }
      this.load();
    } catch {
      app.alerts.show({ type: 'error' }, (this.t('delete_error') as unknown as string) || 'Falha ao remover o plano.');
    }
  }

  cycleLabel(p: any): string {
    if (p.billing_cycle === 'monthly') return (this.t('cycle_monthly') as unknown as string) || 'Mensal';
    if (p.billing_cycle === 'yearly') return (this.t('cycle_yearly') as unknown as string) || 'Anual';
    return (this.t('cycle_one_time') as unknown as string) || 'Único';
  }

  view() {
    return (
      <>
        <div className="MarketplaceAdmin-header">
          <div>
            <h2>{this.t('title') || 'Planos'}</h2>
            <p className="MarketplaceAdmin-subtitle">
              {this.t('subtitle') || 'Níveis de assinatura que concedem um grupo do Flarum e/ou disparam um webhook.'}
            </p>
          </div>
          <div className="MarketplaceAdmin-actions">
            <Button className="Button Button--primary" icon="fas fa-plus" onclick={() => this.openForm(null)}>
              {this.t('new') || 'Novo plano'}
            </Button>
          </div>
        </div>

        {this.loading ? (
          <Skeleton variant="table" rows={4} />
        ) : this.error ? (
          <EmptyState
            icon="fa-exclamation-triangle"
            title={(this.t('load_error') as unknown as string) || 'Falha ao carregar os planos.'}
            cta={{ label: (this.t('retry') as unknown as string) || 'Tentar novamente', icon: 'fa-sync-alt', onclick: () => this.load() }}
          />
        ) : this.plans.length === 0 ? (
          <EmptyState
            icon="fa-layer-group"
            title={(this.t('empty_title') as unknown as string) || 'Nenhum plano ainda'}
            description={
              (this.t('empty_hint') as unknown as string) ||
              'Crie um plano para conceder um grupo do Flarum (badge/permissões) e/ou disparar um webhook ao ativar/cancelar. Defina preço e ciclo (mensal/anual/único).'
            }
            cta={{ label: (this.t('new') as unknown as string) || 'Novo plano', icon: 'fa-plus', onclick: () => this.openForm(null) }}
          />
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{this.t('col_name') || 'Plano'}</th>
                <th>{this.t('col_price') || 'Preço'}</th>
                <th>{this.t('col_cycle') || 'Ciclo'}</th>
                <th>{this.t('col_group') || 'Grupo concedido'}</th>
                <th>{this.t('col_webhook') || 'Webhook'}</th>
                <th>{this.t('col_active') || 'Ativo'}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.plans.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>{p.name}</td>
                  <td>
                    <strong>{formatMoney(p.price)}</strong>
                  </td>
                  <td>{this.cycleLabel(p)}</td>
                  <td>
                    {p.grants_group_id ? (
                      <span className="MarketplaceBadge">
                        <i className="fas fa-user-shield" /> {this.groups[p.grants_group_id] || '#' + p.grants_group_id}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--mp-muted)' }}>—</span>
                    )}
                  </td>
                  <td>
                    {p.plan_webhook_url ? (
                      <i className="fas fa-check" style={{ color: '#16a34a' }} title={p.plan_webhook_url} />
                    ) : (
                      <span style={{ color: 'var(--mp-muted)' }}>—</span>
                    )}
                  </td>
                  <td>
                    <span style={{ color: p.active ? '#16a34a' : 'var(--mp-muted)' }}>
                      {p.active ? this.t('active_yes') || 'Sim' : this.t('active_no') || 'Não'}
                    </span>
                  </td>
                  <td>
                    <Button
                      className="Button Button--icon"
                      icon="fas fa-edit"
                      title={(this.t('edit') as unknown as string) || 'Editar'}
                      onclick={() => this.openForm(p)}
                    />
                    <Button
                      className="Button Button--icon"
                      icon={p.active ? 'fas fa-eye-slash' : 'fas fa-eye'}
                      title={(this.t(p.active ? 'deactivate' : 'activate') as unknown as string) || (p.active ? 'Desativar' : 'Ativar')}
                      onclick={() => this.toggleActive(p)}
                    />
                    <Button
                      className="Button Button--icon MarketplaceAdmin-danger"
                      icon="fas fa-trash"
                      title={(this.t('delete_hard') as unknown as string) || 'Apagar'}
                      onclick={() => this.removeHard(p)}
                    />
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
