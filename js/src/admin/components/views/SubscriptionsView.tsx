import app from 'flarum/admin/app';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Skeleton from '../../../common/components/Skeleton';
import Button from 'flarum/common/components/Button';
import { api } from '../../../common/utils/api';
import { confirmAsync } from '../../../common/components/confirmAsync';

declare const m: any;

interface Attrs {
  page: any;
}

export default class SubscriptionsView {
  subs: any[] = [];
  loading = true;
  search = '';
  status = '';
  showForm = false;
  saving = false;
  private searchTimer: any = null;
  // Pickers data
  productOpts: Array<{ id: number; name: string; billing_cycle: string }> = [];
  userOpts: Array<{ id: number; username: string; email: string }> = [];
  userSearch = '';
  userSearchTimer: any = null;
  draft = this.emptyDraft();

  emptyDraft() {
    return {
      user_id: 0,
      user_label: '',
      product_id: 0,
      status: 'active',
      started_at: '',
      current_period_end: '',
      cancel_at_period_end: false,
      sync_stripe: true, // Cria Customer + Subscription no Stripe
      charge_next_cycle_only: true, // trial_end = period_end (não cobra agora)
      send_email: true,
    };
  }

  oninit() {
    this.load();
    this.loadProducts();
  }

  async loadProducts() {
    try {
      const r = await api('GET', '/marketplace/admin/products');
      this.productOpts = ((r.data ?? []) as any[])
        .filter((p) => p.billing_cycle === 'monthly' || p.billing_cycle === 'yearly')
        .map((p) => ({ id: p.id, name: p.name, billing_cycle: p.billing_cycle }));
      m.redraw();
    } catch {
      /* silent */
    }
  }

  async searchUsers() {
    if (!this.userSearch || this.userSearch.length < 2) {
      this.userOpts = [];
      m.redraw();
      return;
    }
    try {
      // Flarum: GET /api/users?filter[q]=...
      const apiUrl = (app.forum.attribute('apiUrl') || '/api') + '/users?filter[q]=' + encodeURIComponent(this.userSearch);
      const res = await fetch(apiUrl, {
        credentials: 'include',
        headers: { 'X-CSRF-Token': app.session.csrfToken },
      });
      const json = await res.json();
      const items = ((json?.data ?? []) as any[]).slice(0, 8).map((u) => ({
        id: Number(u.id),
        username: u.attributes?.username ?? '',
        email: u.attributes?.email ?? '',
      }));
      this.userOpts = items;
    } catch {
      this.userOpts = [];
    }
    m.redraw();
  }

  async saveManual() {
    if (this.saving) return;
    if (!this.draft.user_id || !this.draft.product_id) {
      app.alerts.show({ type: 'error' }, this.t('manual_missing_user_product') || 'Selecione cliente e produto');
      return;
    }
    this.saving = true;
    try {
      const r = await api('POST', '/marketplace/admin/subscriptions', this.draft);
      const sentEmail = !!r.data?.email_sent;
      const stripeSynced = !!r.data?.stripe_synced;
      const stripeError = r.data?.stripe_error as string | null | undefined;

      // Múltiplas mensagens — uma por aspecto. Erro Stripe vira warning.
      if (this.draft.sync_stripe && stripeError) {
        app.alerts.show(
          { type: 'warning' },
          ((this.t('manual_stripe_failed') as any) || 'Assinatura criada localmente, mas Stripe falhou: ') + stripeError
        );
      } else if (this.draft.sync_stripe && stripeSynced) {
        app.alerts.show(
          { type: 'success' },
          this.draft.charge_next_cycle_only
            ? this.t('manual_stripe_synced_trial') || 'Assinatura criada no Stripe em modo trial - cliente só será cobrado na próxima renovação'
            : this.t('manual_stripe_synced') || 'Assinatura criada e sincronizada no Stripe'
        );
      } else {
        app.alerts.show({ type: 'success' }, this.t('manual_created') || 'Assinatura criada');
      }
      if (this.draft.send_email && !sentEmail) {
        app.alerts.show({ type: 'warning' }, this.t('manual_created_email_failed') || 'O e-mail informativo falhou (veja log do cliente)');
      }
      this.draft = this.emptyDraft();
      this.userOpts = [];
      this.userSearch = '';
      this.showForm = false;
      await this.load();
    } catch (e: any) {
      const err = e?.response?.error ?? 'error';
      app.alerts.show({ type: 'error' }, this.t('err_' + err) || this.t('manual_error') || 'Erro ao criar');
    } finally {
      this.saving = false;
      m.redraw();
    }
  }

  async load() {
    this.loading = true;
    m.redraw();
    const params = new URLSearchParams();
    if (this.search) params.set('search', this.search);
    if (this.status) params.set('status', this.status);
    const r = await api('GET', '/marketplace/admin/subscriptions?' + params.toString());
    this.subs = r.data ?? [];
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.subscriptions.' + k, vars);
  }

  renderManualForm() {
    return (
      <div className="MpAdminForm">
        <div className="MpAdminForm-head">
          <h3>
            <i className="fas fa-user-plus" /> {this.t('manual_title') || 'Cadastrar cliente existente'}
          </h3>
          <button
            type="button"
            className="MpAdminForm-close"
            onclick={() => {
              this.showForm = false;
            }}
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">1</span>
            {this.t('manual_section_user') || 'Cliente'}
          </legend>
          <div className="MpAdminForm-field">
            <label>{this.t('manual_field_user') || 'Buscar cliente (username ou email)'}</label>
            {this.draft.user_id ? (
              <div className="MarketplaceAdmin-pickedUser">
                <i className="fas fa-check-circle" />
                <strong>{this.draft.user_label}</strong>
                <button
                  type="button"
                  className="Button Button--link"
                  onclick={() => {
                    this.draft.user_id = 0;
                    this.draft.user_label = '';
                  }}
                >
                  <i className="fas fa-times" /> {this.t('change') || 'Trocar'}
                </button>
              </div>
            ) : (
              <>
                <input
                  className="FormControl"
                  placeholder={(this.t('manual_placeholder_user') as unknown as string) || 'Digite username ou email...'}
                  value={this.userSearch}
                  oninput={(e: InputEvent) => {
                    this.userSearch = (e.target as HTMLInputElement).value;
                    if (this.userSearchTimer) clearTimeout(this.userSearchTimer);
                    this.userSearchTimer = setTimeout(() => this.searchUsers(), 250);
                  }}
                />
                {this.userOpts.length > 0 && (
                  <ul className="MarketplaceAdmin-userResults">
                    {this.userOpts.map((u) => (
                      <li
                        key={u.id}
                        onclick={() => {
                          this.draft.user_id = u.id;
                          this.draft.user_label = `${u.username} (${u.email})`;
                          this.userOpts = [];
                          this.userSearch = '';
                          m.redraw();
                        }}
                      >
                        <strong>{u.username}</strong>
                        <small>{u.email}</small>
                      </li>
                    ))}
                  </ul>
                )}
                <small className="MpAdminForm-hint">
                  <i className="fas fa-info-circle" />
                  {this.t('manual_hint_user') || 'O cliente precisa ter conta no fórum. Para criar conta primeiro, vá em Usuários do Flarum.'}
                </small>
              </>
            )}
          </div>
        </fieldset>

        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">2</span>
            {this.t('manual_section_product') || 'Produto e cobrança'}
          </legend>
          <div className="MpAdminForm-row MpAdminForm-row--2col">
            <div className="MpAdminForm-field">
              <label>{this.t('manual_field_product') || 'Produto (assinatura)'}</label>
              <select
                className="FormControl"
                value={this.draft.product_id}
                onchange={(e: Event) => {
                  this.draft.product_id = Number((e.target as HTMLSelectElement).value);
                }}
              >
                {[
                  <option key="__static" value={0}>
                    {this.t('manual_pick_product') || '- escolha um produto -'}
                  </option>,
                  ...this.productOpts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.billing_cycle === 'yearly' ? 'Anual' : 'Mensal'})
                    </option>
                  )),
                ]}
              </select>
              <small className="MpAdminForm-hint">
                <i className="fas fa-info-circle" />
                {this.t('manual_hint_product') || 'Apenas produtos com billing_cycle = monthly ou yearly aparecem aqui.'}
              </small>
            </div>
            <div className="MpAdminForm-field">
              <label>{this.t('manual_field_status') || 'Status'}</label>
              <select
                className="FormControl"
                value={this.draft.status}
                onchange={(e: Event) => {
                  this.draft.status = (e.target as HTMLSelectElement).value;
                }}
              >
                <option value="active">{this.t('status_active')}</option>
                <option value="trialing">{this.t('status_trialing')}</option>
                <option value="past_due">{this.t('status_past_due')}</option>
                <option value="canceled">{this.t('status_cancelled')}</option>
              </select>
              <small className="MpAdminForm-hint">{this.t('manual_hint_status') || 'Use "active" para clientes que estão pagando agora.'}</small>
            </div>
          </div>
        </fieldset>

        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">3</span>
            {this.t('manual_section_period') || 'Período'}
            <small className="MpAdminForm-legendHint">{this.t('manual_period_hint') || '(deixe vazio para auto-calcular)'}</small>
          </legend>
          <div className="MpAdminForm-row MpAdminForm-row--2col">
            <div className="MpAdminForm-field">
              <label>{this.t('manual_field_started') || 'Início da assinatura'}</label>
              <input
                className="FormControl"
                type="datetime-local"
                value={this.draft.started_at}
                oninput={(e: InputEvent) => {
                  this.draft.started_at = (e.target as HTMLInputElement).value;
                }}
              />
              <small className="MpAdminForm-hint">{this.t('manual_hint_started') || 'Vazio = agora.'}</small>
            </div>
            <div className="MpAdminForm-field">
              <label>{this.t('manual_field_period_end') || 'Próxima renovação'}</label>
              <input
                className="FormControl"
                type="datetime-local"
                value={this.draft.current_period_end}
                oninput={(e: InputEvent) => {
                  this.draft.current_period_end = (e.target as HTMLInputElement).value;
                }}
              />
              <small className="MpAdminForm-hint">
                {this.t('manual_hint_period_end') || 'Vazio = +1 mês ou +1 ano (conforme o cycle do produto).'}
              </small>
            </div>
          </div>
        </fieldset>

        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">4</span>
            {this.t('manual_section_stripe') || 'Stripe'}
          </legend>

          <div className="MpAdminForm-field MpAdminForm-field--check">
            <label className="MpAdminForm-checkLabel">
              <input
                type="checkbox"
                checked={this.draft.sync_stripe}
                onchange={(e: Event) => {
                  this.draft.sync_stripe = (e.target as HTMLInputElement).checked;
                }}
              />
              <strong>{this.t('manual_field_sync_stripe') || 'Criar assinatura no Stripe automaticamente'}</strong>
            </label>
            <small className="MpAdminForm-hint">
              <i className="fas fa-info-circle" />
              {this.t('manual_hint_sync_stripe') ||
                'Cria/encontra o Customer pelo e-mail do cliente e abre uma Subscription no Stripe vinculada ao stripe_price_id do produto. Se desligar, a assinatura fica somente local - você gerencia cobranças por fora.'}
            </small>
          </div>

          <div className="MpAdminForm-field MpAdminForm-field--check" style={'opacity:' + (this.draft.sync_stripe ? '1' : '0.5')}>
            <label className="MpAdminForm-checkLabel">
              <input
                type="checkbox"
                disabled={!this.draft.sync_stripe}
                checked={this.draft.charge_next_cycle_only}
                onchange={(e: Event) => {
                  this.draft.charge_next_cycle_only = (e.target as HTMLInputElement).checked;
                }}
              />
              <strong>{this.t('manual_field_charge_next') || 'Cobrar apenas no próximo ciclo'}</strong>
            </label>
            <small className="MpAdminForm-hint">
              <i className="fas fa-info-circle" />
              {this.t('manual_hint_charge_next') ||
                'Recomendado para clientes legados. Stripe cria a sub em estado "trialing" até a próxima renovação - ZERO cobrança imediata. Na data de renovação o cliente é cobrado normalmente. Se desmarcar, Stripe vai tentar cobrar agora (precisa de método de pagamento já vinculado ao Customer).'}
            </small>
          </div>
        </fieldset>

        <fieldset className="MpAdminForm-section">
          <legend>
            <span className="MpAdminForm-num">5</span>
            {this.t('manual_section_email') || 'Notificação ao cliente'}
          </legend>
          <div className="MpAdminForm-field MpAdminForm-field--check">
            <label className="MpAdminForm-checkLabel">
              <input
                type="checkbox"
                checked={this.draft.send_email}
                onchange={(e: Event) => {
                  this.draft.send_email = (e.target as HTMLInputElement).checked;
                }}
              />
              <strong>{this.t('manual_field_send_email') || 'Enviar e-mail informativo ao cliente'}</strong>
            </label>
            <small className="MpAdminForm-hint">
              <i className="fas fa-info-circle" />
              {this.t('manual_hint_send_email') ||
                'Avisa o cliente que a assinatura foi cadastrada, com produto, status e próxima renovação. Útil ao migrar clientes legados.'}
            </small>
          </div>
        </fieldset>

        <div className="MpAdminForm-foot">
          <Button
            className="Button"
            onclick={() => {
              this.showForm = false;
            }}
            disabled={this.saving}
          >
            {this.t('cancel') || 'Cancelar'}
          </Button>
          <Button className="Button Button--primary" loading={this.saving} onclick={() => this.saveManual()}>
            <i className="fas fa-check" /> {this.t('manual_save') || 'Cadastrar assinatura'}
          </Button>
        </div>
      </div>
    );
  }

  async cancel(sub: any, mode: 'now' | 'end_of_period') {
    const ok = await confirmAsync({
      title: (this.t('cancel_title') as unknown as string) || 'Cancelar assinatura',
      message: (mode === 'now' ? this.t('confirm_cancel_now') : this.t('confirm_cancel_eop')) as unknown as string,
      confirmLabel: (this.t('cancel_action') as unknown as string) || 'Cancelar',
      danger: mode === 'now',
    });
    if (!ok) return;
    try {
      const r = await api('DELETE', `/marketplace/admin/subscriptions/${sub.id}`, { mode });
      Object.assign(sub, r.data);
      app.alerts.show({ type: 'success' }, this.t('cancelled'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('cancel_error'));
    }
    m.redraw();
  }

  /** ID da sub que está sendo reativada (pra spinner inline no botão). */
  reactivating: number | null = null;

  /**
   * Reativa uma assinatura. Dois fluxos:
   *  - **Resume**: sub ativa com cancelamento agendado → desfaz o flag.
   *  - **Resurrect**: sub cancelada/expirada → CRIA NOVA sub no Stripe.
   *    Confirmação extra porque pode haver cobrança imediata.
   */
  async reactivate(sub: any) {
    if (this.reactivating !== null) return;

    const isTerminal = ['cancelled', 'canceled', 'incomplete_expired', 'unpaid'].includes(sub.status);

    const firstOk = await confirmAsync({
      title: isTerminal
        ? (this.t('confirm_resurrect_title') as unknown as string) || 'Recriar assinatura no Stripe'
        : (this.t('confirm_reactivate_title') as unknown as string) || 'Reativar assinatura',
      message: isTerminal
        ? (this.t('confirm_resurrect') as unknown as string) ||
          'A assinatura está CANCELADA. Reativar vai criar uma NOVA assinatura no Stripe vinculada ao mesmo cliente. Isso pode gerar cobrança imediata se houver cartão salvo. Continuar?'
        : (this.t('confirm_reactivate') as unknown as string) ||
          'Reativar a assinatura? O cancelamento agendado será desfeito e ela volta a renovar no fim do ciclo atual.',
      confirmLabel: isTerminal ? 'Recriar' : 'Reativar',
      danger: isTerminal,
    });
    if (!firstOk) return;

    let body: any = {};
    if (isTerminal) {
      const wantTrial = await confirmAsync({
        title: (this.t('confirm_resurrect_trial_title') as unknown as string) || 'Período de graça?',
        message:
          (this.t('confirm_resurrect_trial') as unknown as string) ||
          'Definir um período de graça antes da primeira cobrança? Confirmar = sim (você informará a data); Cancelar = cobrar agora se houver cartão.',
        confirmLabel: (this.t('confirm_resurrect_trial_yes') as unknown as string) || 'Definir graça',
        cancelLabel: (this.t('confirm_resurrect_trial_no') as unknown as string) || 'Cobrar agora',
      });
      if (wantTrial) {
        const days = window.prompt(
          (this.t('confirm_resurrect_days') as unknown as string) || 'Quantos dias de graça antes da primeira cobrança? (1-90)',
          '7'
        );
        const n = Math.max(1, Math.min(90, Number(days) || 0));
        if (n > 0) {
          body.trial_end = Math.floor(Date.now() / 1000) + n * 86400;
        }
      }

      const finalOk = await confirmAsync({
        title: (this.t('confirm_resurrect_final_title') as unknown as string) || 'Confirmar recriação',
        message:
          (this.t('confirm_resurrect_final') as unknown as string) ||
          'Última confirmação: criar nova assinatura Stripe agora? Esta ação substitui o registro Stripe antigo e pode cobrar o cliente.',
        confirmLabel: (this.t('confirm_resurrect_final_action') as unknown as string) || 'Criar agora',
        danger: true,
      });
      if (!finalOk) return;
    }

    this.reactivating = sub.id;
    m.redraw();
    try {
      const r = await api('POST', `/marketplace/admin/subscriptions/${sub.id}/reactivate`, body);
      Object.assign(sub, r.data);
      const successKey = r.data.mode === 'resurrected' ? 'resurrected' : 'reactivated';
      app.alerts.show({ type: 'success' }, this.t(successKey) || 'Assinatura reativada');
    } catch (e: any) {
      const code = e?.response?.error ?? 'reactivate_error';
      app.alerts.show({ type: 'error' }, this.t(code) || this.t('reactivate_error') || 'Não foi possível reativar');
    } finally {
      this.reactivating = null;
      m.redraw();
    }
  }

  view() {
    return (
      <>
        <div className="MarketplaceAdmin-header">
          <h2>{this.t('title')}</h2>
          <div className="MarketplaceAdmin-actions">
            <Button
              className="Button Button--primary"
              onclick={() => {
                this.showForm = !this.showForm;
                if (this.showForm) this.draft = this.emptyDraft();
              }}
            >
              <i className={'fas ' + (this.showForm ? 'fa-times' : 'fa-user-plus')} />{' '}
              {this.showForm ? this.t('cancel') || 'Cancelar' : this.t('register_existing') || 'Cadastrar cliente existente'}
            </Button>
            <select
              className="FormControl"
              value={this.status}
              onchange={(e: Event) => {
                this.status = (e.target as HTMLSelectElement).value;
                this.load();
              }}
            >
              <option value="">{this.t('all_statuses')}</option>
              <option value="active">{this.t('status_active')}</option>
              <option value="trialing">{this.t('status_trialing')}</option>
              <option value="past_due">{this.t('status_past_due')}</option>
              <option value="cancelled">{this.t('status_cancelled')}</option>
              <option value="incomplete">{this.t('status_incomplete')}</option>
              <option value="unpaid">{this.t('status_unpaid')}</option>
            </select>
            <input
              className="FormControl"
              placeholder={this.t('search') as unknown as string}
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

        {this.showForm && this.renderManualForm()}

        {this.loading ? (
          <Skeleton variant="table" rows={5} />
        ) : this.subs.length === 0 ? (
          <p className="helpText">—</p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{this.t('user')}</th>
                <th>{this.t('product')}</th>
                <th>{this.t('cycle')}</th>
                <th>{this.t('status')}</th>
                <th>{this.t('renews_at')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {this.subs.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td>
                    <strong>{s.username}</strong>
                    <br />
                    <small style={{ color: 'var(--mp-muted)' }}>{s.email}</small>
                  </td>
                  <td>
                    <strong>{s.product_name}</strong>
                    {s.package_name && (
                      <>
                        <br />
                        <code style={{ fontSize: 11 }}>{s.package_name}</code>
                      </>
                    )}
                  </td>
                  <td>{s.billing_cycle}</td>
                  <td>
                    <span className={`MarketplaceBadge MarketplaceBadge--${this.statusClass(s.status)}`}>{s.status}</span>
                    {s.cancel_at_period_end && (
                      <>
                        <br />
                        <small style={{ color: 'var(--mp-warning)' }}>{this.t('ends_after_period')}</small>
                      </>
                    )}
                  </td>
                  <td>{s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : '-'}</td>
                  <td>
                    {/* Resume: sub vigente com cancelamento agendado. */}
                    {['active', 'trialing', 'past_due'].includes(s.status) && s.cancel_at_period_end && (
                      <button
                        className="Button Button--text"
                        disabled={this.reactivating === s.id}
                        onclick={() => this.reactivate(s)}
                        style={{ color: 'var(--mp-success)' }}
                        title={(this.t('reactivate_resume_title') as unknown as string) || 'Desfazer cancelamento agendado'}
                      >
                        <i className={this.reactivating === s.id ? 'fas fa-circle-notch fa-spin' : 'fas fa-redo'} />{' '}
                        {this.t('reactivate') || 'Reativar'}
                      </button>
                    )}
                    {/* Resurrect: sub cancelada/expirada — cria nova sub no Stripe. */}
                    {['cancelled', 'canceled', 'incomplete_expired', 'unpaid'].includes(s.status) && (
                      <button
                        className="Button Button--text"
                        disabled={this.reactivating === s.id}
                        onclick={() => this.reactivate(s)}
                        style={{ color: 'var(--mp-warning)' }}
                        title={
                          (this.t('reactivate_resurrect_title') as unknown as string) || 'Criar nova assinatura no Stripe vinculada ao mesmo cliente'
                        }
                      >
                        <i className={this.reactivating === s.id ? 'fas fa-circle-notch fa-spin' : 'fas fa-magic'} />{' '}
                        {this.t('resurrect') || 'Reativar (recriar)'}
                      </button>
                    )}
                    {['active', 'trialing', 'past_due'].includes(s.status) && !s.cancel_at_period_end && (
                      <button className="Button Button--text" onclick={() => this.cancel(s, 'end_of_period')}>
                        <i className="fas fa-hourglass-end" /> {this.t('cancel_at_eop')}
                      </button>
                    )}
                    {['active', 'trialing', 'past_due'].includes(s.status) && (
                      <button className="Button Button--text" onclick={() => this.cancel(s, 'now')} style={{ color: 'var(--mp-danger)' }}>
                        <i className="fas fa-ban" /> {this.t('cancel_now')}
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

  statusClass(s: string): string {
    switch (s) {
      case 'active':
      case 'trialing':
        return 'paid';
      case 'past_due':
      case 'unpaid':
      case 'incomplete':
        return 'pending';
      case 'cancelled':
      case 'canceled':
      case 'incomplete_expired':
        return 'cancelled';
      default:
        return 'disabled';
    }
  }
}
