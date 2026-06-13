import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import Skeleton from '../../../common/components/Skeleton';
import EmptyState from '../../../common/components/EmptyState';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';
import { formatMoney } from '../../../common/utils/currency';
import ProductFormModal from '../ProductFormModal';

declare const m: any;

interface Attrs {
  page: any;
}

/**
 * Aba "Planos" (tiers). Um plano é um produto que concede um grupo do Flarum
 * e/ou dispara um webhook externo. Esta tela lista só esses produtos e abre o
 * mesmo ProductFormModal (seção "Plano (tier)") para criar/editar. Defina preço
 * e ciclo (mensal/anual/único) e vários produtos-plano = vários níveis.
 */
export default class PlansView {
  attrs!: Attrs;
  plans: any[] = [];
  categories: any[] = [];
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
      const [p, c] = await Promise.all([api('GET', '/marketplace/admin/products'), api('GET', '/marketplace/admin/categories')]);
      this.categories = c.data ?? [];
      this.plans = (p.data ?? []).filter((x: any) => x.grants_group_id || (x.plan_webhook_url && x.plan_webhook_url !== ''));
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
    app.modal.show(ProductFormModal as any, {
      product: plan,
      categories: this.categories,
      onSaved: () => this.load(),
    });
  }

  async remove(id: number) {
    const ok = await confirmAsync({
      title: (this.t('confirm_delete_title') as unknown as string) || 'Excluir plano',
      message: (this.t('confirm_delete') as unknown as string) || 'Tem certeza? Compradores atuais perdem o acesso concedido.',
      confirmLabel: (this.t('confirm_delete_action') as unknown as string) || 'Excluir',
      danger: true,
    });
    if (!ok) return;
    try {
      await api('DELETE', `/marketplace/admin/products/${id}`);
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
                    <Button className="Button Button--icon" icon="fas fa-edit" onclick={() => this.openForm(p)} />
                    <Button className="Button Button--icon" icon="fas fa-trash" onclick={() => this.remove(p.id)} />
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
