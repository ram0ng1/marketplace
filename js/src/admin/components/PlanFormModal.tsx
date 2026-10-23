import app from 'flarum/admin/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';

declare const m: any;

type BillingCycle = 'one_time' | 'monthly' | 'yearly';

const WEBHOOK_EVENTS = ['activated', 'cancelled', 'renewed', 'payment_failed', 'expiring_soon'] as const;
type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

interface Attrs extends IInternalModalAttrs {
  plan: any | null;
  onSaved: () => void;
}

/**
 * Modal dedicado de plano (tier), enxuto e independente do ProductFormModal.
 * Um plano e um produto digital que concede um ou mais grupos do Flarum e/ou
 * dispara um webhook (assinado por HMAC, com allowlist de eventos). So expoe os
 * campos do plano: nome, preco, ciclo, descricao, beneficios, grupos
 * concedidos, webhook (url + segredo + eventos) e ativo.
 */
export default class PlanFormModal extends Modal<Attrs> {
  form = {
    name: '',
    price: 0,
    price_yearly: null as number | null,
    billing_cycle: 'monthly' as BillingCycle,
    description: '',
    features: '',
    plan_group_ids: [] as number[],
    plan_webhook_url: '',
    plan_webhook_secret: '',
    plan_webhook_events: [] as WebhookEvent[],
    plan_notify: false,
    plan_notify_admin: false,
    plan_email_subject: '',
    plan_email_body: '',
    plan_expiry_reminder_days: null as number | null,
    plan_welcome_discussion: false,
    plan_welcome_title: '',
    plan_welcome_body: '',
    plan_welcome_tag_id: null as number | null,
    plan_welcome_dm: '',
    plan_grants_product_ids: [] as number[],
    plan_grants_bundle_id: null as number | null,
    active: true,
  };
  groups: Array<{ id: number; nameSingular: string }> = [];
  tags: Array<{ id: number; name: string }> = [];
  products: Array<{ id: number; name: string; type: string }> = [];
  bundles: Array<{ id: number; name: string }> = [];
  saving = false;

  oninit(vnode: Mithril.Vnode<Attrs, this>) {
    super.oninit(vnode);
    const p = this.attrs.plan;
    if (p) {
      // Grupos: prefere a lista nova (plan_group_ids); cai no legado single
      // (grants_group_id) quando só ele estiver definido.
      let groupIds: number[] = Array.isArray(p.plan_group_ids) ? p.plan_group_ids.map((g: any) => Number(g)).filter((g: number) => g > 0) : [];
      if (groupIds.length === 0 && p.grants_group_id) {
        const legacy = Number(p.grants_group_id);
        if (legacy > 0) groupIds = [legacy];
      }
      const events: WebhookEvent[] = Array.isArray(p.plan_webhook_events)
        ? (p.plan_webhook_events.filter((e: any) => WEBHOOK_EVENTS.includes(e)) as WebhookEvent[])
        : [];
      this.form = {
        name: p.name || '',
        price: Number(p.price) || 0,
        price_yearly: p.price_yearly != null && p.price_yearly !== '' ? Number(p.price_yearly) : null,
        billing_cycle: (['one_time', 'monthly', 'yearly'].includes(p.billing_cycle) ? p.billing_cycle : 'monthly') as BillingCycle,
        description: p.description || '',
        features: p.features || '',
        plan_group_ids: groupIds,
        plan_webhook_url: p.plan_webhook_url || '',
        plan_webhook_secret: p.plan_webhook_secret || '',
        plan_webhook_events: events,
        plan_notify: !!p.plan_notify,
        plan_notify_admin: !!p.plan_notify_admin,
        plan_email_subject: p.plan_email_subject || '',
        plan_email_body: p.plan_email_body || '',
        plan_expiry_reminder_days:
          p.plan_expiry_reminder_days != null && p.plan_expiry_reminder_days !== '' ? Number(p.plan_expiry_reminder_days) : null,
        plan_welcome_discussion: !!p.plan_welcome_discussion,
        plan_welcome_title: p.plan_welcome_title || '',
        plan_welcome_body: p.plan_welcome_body || '',
        plan_welcome_tag_id: p.plan_welcome_tag_id != null && p.plan_welcome_tag_id !== '' ? Number(p.plan_welcome_tag_id) : null,
        plan_welcome_dm: p.plan_welcome_dm || '',
        plan_grants_product_ids: Array.isArray(p.plan_grants_product_ids)
          ? p.plan_grants_product_ids.map((g: any) => Number(g)).filter((g: number) => g > 0)
          : [],
        plan_grants_bundle_id: p.plan_grants_bundle_id != null && p.plan_grants_bundle_id !== '' ? Number(p.plan_grants_bundle_id) : null,
        active: p.active === undefined ? true : !!p.active,
      };
    }
    this.loadGroups();
    this.loadTags();
    this.loadGrantOptions();
  }

  async loadGroups() {
    try {
      const groups = (await app.store.find('groups')) as unknown as any[];
      this.groups = (groups || []).filter((g: any) => Number(g.id()) !== 2).map((g: any) => ({ id: Number(g.id()), nameSingular: g.nameSingular() }));
      m.redraw();
    } catch {
      this.groups = [];
    }
  }

  /**
   * Carrega as tags do flarum/tags para o select da discussao de boas-vindas.
   * Best-effort: quando a extensao nao esta instalada o endpoint falha e cai no
   * input numerico de id manual. So tags primarias (sem pai) servem de tag
   * principal de uma discussao.
   */
  async loadTags() {
    try {
      const tags = (await app.store.find('tags')) as unknown as any[];
      this.tags = (tags || []).filter((tag: any) => !tag.isChild || !tag.isChild()).map((tag: any) => ({ id: Number(tag.id()), name: tag.name() }));
      m.redraw();
    } catch {
      this.tags = [];
    }
  }

  /**
   * Carrega produtos e bundles do admin para os seletores de "Produtos incluídos
   * no plano". Best-effort: falha de rede deixa as listas vazias e a seção cai
   * num aviso de "nenhum produto".
   */
  async loadGrantOptions() {
    try {
      const res = await api('GET', '/marketplace/admin/products?limit=500');
      const rows = (res?.data || []) as any[];
      this.products = rows.map((p) => ({ id: Number(p.id), name: String(p.name), type: String(p.type || '') }));
    } catch {
      this.products = [];
    }
    try {
      const res = await api('GET', '/marketplace/admin/bundles');
      const rows = (res?.data || []) as any[];
      this.bundles = rows.map((b) => ({ id: Number(b.id), name: String(b.name) }));
    } catch {
      this.bundles = [];
    }
    m.redraw();
  }

  toggleGrantProduct(id: number, on: boolean) {
    if (on) {
      if (!this.form.plan_grants_product_ids.includes(id)) this.form.plan_grants_product_ids.push(id);
    } else {
      this.form.plan_grants_product_ids = this.form.plan_grants_product_ids.filter((p) => p !== id);
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.plans.' + k, vars);
  }

  /**
   * Tokens que o admin pode usar nos textos de e-mail/discussao/DM. Passados como
   * params do ICU para que o translator renderize o nome literal ({plano},
   * {usuario}) em vez de {undefined} — o placeholder do locale e o proprio token.
   */
  tokenVars() {
    return { plano: '{plano}', usuario: '{usuario}' };
  }

  toggleGroup(id: number, on: boolean) {
    if (on) {
      if (!this.form.plan_group_ids.includes(id)) this.form.plan_group_ids.push(id);
    } else {
      this.form.plan_group_ids = this.form.plan_group_ids.filter((g) => g !== id);
    }
  }

  toggleEvent(ev: WebhookEvent, on: boolean) {
    if (on) {
      if (!this.form.plan_webhook_events.includes(ev)) this.form.plan_webhook_events.push(ev);
    } else {
      this.form.plan_webhook_events = this.form.plan_webhook_events.filter((e) => e !== ev);
    }
  }

  generateSecret() {
    const bytes = new Uint8Array(24);
    (window.crypto || (window as any).msCrypto).getRandomValues(bytes);
    this.form.plan_webhook_secret = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    m.redraw();
  }

  className() {
    return 'Modal--medium MpAdminModal MpAdminModal--md PlanFormModal';
  }

  title() {
    return this.attrs.plan ? this.t('edit') : this.t('new');
  }

  content() {
    return (
      <div className="MpAdminModal-inner">
        <div className="Modal-body">
          <div className="MpForm">
            <div className="Form-group">
              <label>{this.t('form_name')}</label>
              <input
                className="FormControl"
                value={this.form.name}
                oninput={(e: InputEvent) => (this.form.name = (e.target as HTMLInputElement).value)}
              />
            </div>

            <div className="Form-group" style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label>{this.t('form_price')}</label>
                <input
                  className="FormControl"
                  type="number"
                  min="0"
                  step="0.01"
                  value={this.form.price}
                  oninput={(e: InputEvent) => (this.form.price = Number((e.target as HTMLInputElement).value))}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label>{this.t('form_cycle')}</label>
                <select
                  className="FormControl"
                  value={this.form.billing_cycle}
                  onchange={(e: Event) => (this.form.billing_cycle = (e.target as HTMLSelectElement).value as BillingCycle)}
                >
                  <option value="monthly">{this.t('cycle_monthly')}</option>
                  <option value="yearly">{this.t('cycle_yearly')}</option>
                  <option value="one_time">{this.t('cycle_one_time')}</option>
                </select>
              </div>
            </div>

            <div className="Form-group">
              <label>{this.t('form_price_yearly')}</label>
              <input
                className="FormControl"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={this.form.price_yearly ?? ''}
                oninput={(e: InputEvent) => {
                  const v = (e.target as HTMLInputElement).value;
                  this.form.price_yearly = v === '' ? null : Number(v);
                }}
              />
              <p className="helpText">{this.t('form_price_yearly_hint')}</p>
            </div>

            <div className="Form-group">
              <label>{this.t('form_description')}</label>
              <textarea
                className="FormControl"
                rows={2}
                value={this.form.description}
                oninput={(e: InputEvent) => (this.form.description = (e.target as HTMLTextAreaElement).value)}
              />
            </div>

            <div className="Form-group">
              <label>{this.t('form_features')}</label>
              <textarea
                className="FormControl"
                rows={3}
                value={this.form.features}
                oninput={(e: InputEvent) => (this.form.features = (e.target as HTMLTextAreaElement).value)}
              />
              <p className="helpText">{this.t('form_features_hint')}</p>
            </div>

            <div className="Form-group">
              <label>{this.t('groups_label')}</label>
              <div className="PlanFormModal-groups">
                {this.groups.length === 0 ? (
                  <p className="helpText">{this.t('plan_no_group')}</p>
                ) : (
                  this.groups.map((g) => (
                    <label key={g.id} style={{ display: 'block' }}>
                      <input
                        type="checkbox"
                        checked={this.form.plan_group_ids.includes(g.id)}
                        onchange={(e: Event) => this.toggleGroup(g.id, (e.target as HTMLInputElement).checked)}
                      />{' '}
                      {g.nameSingular}
                    </label>
                  ))
                )}
              </div>
              <p className="helpText">{this.t('groups_hint')}</p>
            </div>

            <fieldset className="Form-group">
              <legend>{this.t('grants_section')}</legend>
              <p className="helpText">{this.t('grants_hint')}</p>

              <div className="Form-group">
                <label>{this.t('grants_products_label')}</label>
                <div className="PlanFormModal-groups">
                  {this.products.length === 0 ? (
                    <p className="helpText">{this.t('grants_no_products')}</p>
                  ) : (
                    this.products.map((p) => (
                      <label key={p.id} style={{ display: 'block' }}>
                        <input
                          type="checkbox"
                          checked={this.form.plan_grants_product_ids.includes(p.id)}
                          onchange={(e: Event) => this.toggleGrantProduct(p.id, (e.target as HTMLInputElement).checked)}
                        />{' '}
                        {p.name}
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div className="Form-group">
                <label>{this.t('grants_bundle_label')}</label>
                <select
                  className="FormControl"
                  value={this.form.plan_grants_bundle_id ?? ''}
                  onchange={(e: Event) => {
                    const v = (e.target as HTMLSelectElement).value;
                    this.form.plan_grants_bundle_id = v === '' ? null : Number(v);
                  }}
                >
                  {[
                    <option key="__none" value="">
                      {this.t('grants_bundle_none')}
                    </option>,
                    ...this.bundles.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name}
                      </option>
                    )),
                  ]}
                </select>
                <p className="helpText">{this.t('grants_bundle_hint')}</p>
              </div>
            </fieldset>

            <fieldset className="Form-group">
              <legend>{this.t('webhook_section')}</legend>
              <div className="Form-group">
                <label>{this.t('form_webhook')}</label>
                <input
                  className="FormControl"
                  type="url"
                  placeholder="https://exemplo.com/webhook"
                  value={this.form.plan_webhook_url}
                  oninput={(e: InputEvent) => (this.form.plan_webhook_url = (e.target as HTMLInputElement).value)}
                />
                <p className="helpText">{this.t('form_webhook_hint')}</p>
              </div>

              {/* Segredo e eventos só fazem sentido com uma URL de webhook:
                  revelados quando o campo acima está preenchido. */}
              {this.form.plan_webhook_url.trim() !== '' ? (
                <div className="MpReveal">
                  <div className="Form-group">
                    <label>{this.t('webhook_secret_label')}</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        className="FormControl"
                        maxlength={120}
                        style={{ flex: 1 }}
                        value={this.form.plan_webhook_secret}
                        oninput={(e: InputEvent) => (this.form.plan_webhook_secret = (e.target as HTMLInputElement).value)}
                      />
                      <Button className="Button" type="button" onclick={() => this.generateSecret()}>
                        {this.t('webhook_secret_generate')}
                      </Button>
                    </div>
                    <p className="helpText">{this.t('webhook_secret_hint')}</p>
                  </div>

                  <div className="Form-group">
                    <label>{this.t('webhook_events_label')}</label>
                    {WEBHOOK_EVENTS.map((ev) => (
                      <label key={ev} style={{ display: 'block' }}>
                        <input
                          type="checkbox"
                          checked={this.form.plan_webhook_events.includes(ev)}
                          onchange={(e: Event) => this.toggleEvent(ev, (e.target as HTMLInputElement).checked)}
                        />{' '}
                        {this.t('webhook_event_' + ev)}
                      </label>
                    ))}
                    <p className="helpText">{this.t('webhook_events_hint')}</p>
                  </div>
                </div>
              ) : null}
            </fieldset>

            <div className="Form-group">
              <label className="MarketplaceToggle">
                <input
                  type="checkbox"
                  checked={this.form.plan_notify}
                  onchange={(e: Event) => (this.form.plan_notify = (e.target as HTMLInputElement).checked)}
                />
                <span className="MarketplaceToggle-track" />
                <span className="MarketplaceToggle-label">
                  {this.t('notify_label')}
                  <small>{this.t('notify_hint')}</small>
                </span>
              </label>
            </div>

            <div className="Form-group">
              <label className="MarketplaceToggle">
                <input
                  type="checkbox"
                  checked={this.form.plan_notify_admin}
                  onchange={(e: Event) => (this.form.plan_notify_admin = (e.target as HTMLInputElement).checked)}
                />
                <span className="MarketplaceToggle-track" />
                <span className="MarketplaceToggle-label">
                  {this.t('notify_admin_label')}
                  <small>{this.t('notify_admin_hint')}</small>
                </span>
              </label>
            </div>

            <fieldset className="Form-group">
              <legend>{this.t('email_section')}</legend>
              <div className="Form-group">
                <label>{this.t('email_subject_label')}</label>
                <input
                  className="FormControl"
                  maxlength={150}
                  value={this.form.plan_email_subject}
                  oninput={(e: InputEvent) => (this.form.plan_email_subject = (e.target as HTMLInputElement).value)}
                />
              </div>
              <div className="Form-group">
                <label>{this.t('email_body_label')}</label>
                <textarea
                  className="FormControl"
                  rows={4}
                  maxlength={5000}
                  value={this.form.plan_email_body}
                  oninput={(e: InputEvent) => (this.form.plan_email_body = (e.target as HTMLTextAreaElement).value)}
                />
                <p className="helpText">{this.t('email_hint', this.tokenVars())}</p>
              </div>
            </fieldset>

            <fieldset className="Form-group">
              <legend>{this.t('automation_section')}</legend>

              <div className="Form-group">
                <label>{this.t('expiry_reminder_days_label')}</label>
                <input
                  className="FormControl"
                  type="number"
                  min="0"
                  max="365"
                  step="1"
                  placeholder="0"
                  value={this.form.plan_expiry_reminder_days ?? ''}
                  oninput={(e: InputEvent) => {
                    const v = (e.target as HTMLInputElement).value;
                    this.form.plan_expiry_reminder_days = v === '' ? null : Number(v);
                  }}
                />
                <p className="helpText">{this.t('expiry_reminder_days_hint')}</p>
              </div>

              <div className="Form-group">
                <label className="MarketplaceToggle">
                  <input
                    type="checkbox"
                    checked={this.form.plan_welcome_discussion}
                    onchange={(e: Event) => (this.form.plan_welcome_discussion = (e.target as HTMLInputElement).checked)}
                  />
                  <span className="MarketplaceToggle-track" />
                  <span className="MarketplaceToggle-label">
                    {this.t('welcome_discussion_label')}
                    <small>{this.t('welcome_discussion_hint')}</small>
                  </span>
                </label>
              </div>

              {this.form.plan_welcome_discussion ? (
                <div className="MpReveal">
                  <div className="Form-group">
                    <label>{this.t('welcome_title_label')}</label>
                    <input
                      className="FormControl"
                      maxlength={200}
                      value={this.form.plan_welcome_title}
                      oninput={(e: InputEvent) => (this.form.plan_welcome_title = (e.target as HTMLInputElement).value)}
                    />
                  </div>
                  <div className="Form-group">
                    <label>{this.t('welcome_body_label')}</label>
                    <textarea
                      className="FormControl"
                      rows={4}
                      maxlength={5000}
                      value={this.form.plan_welcome_body}
                      oninput={(e: InputEvent) => (this.form.plan_welcome_body = (e.target as HTMLTextAreaElement).value)}
                    />
                    <p className="helpText">{this.t('welcome_body_hint', this.tokenVars())}</p>
                  </div>
                  <div className="Form-group">
                    <label>{this.t('welcome_tag_label')}</label>
                    {this.tags.length > 0 ? (
                      <select
                        className="FormControl"
                        value={this.form.plan_welcome_tag_id ?? ''}
                        onchange={(e: Event) => {
                          const v = (e.target as HTMLSelectElement).value;
                          this.form.plan_welcome_tag_id = v === '' ? null : Number(v);
                        }}
                      >
                        {[
                          <option key="__none" value="">
                            {this.t('welcome_tag_none')}
                          </option>,
                          ...this.tags.map((tag) => (
                            <option key={tag.id} value={String(tag.id)}>
                              {tag.name}
                            </option>
                          )),
                        ]}
                      </select>
                    ) : (
                      <input
                        className="FormControl"
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={this.form.plan_welcome_tag_id ?? ''}
                        oninput={(e: InputEvent) => {
                          const v = (e.target as HTMLInputElement).value;
                          this.form.plan_welcome_tag_id = v === '' ? null : Number(v);
                        }}
                      />
                    )}
                    <p className="helpText">{this.t('welcome_tag_hint')}</p>
                  </div>
                </div>
              ) : null}

              <div className="Form-group">
                <label>{this.t('welcome_dm_label')}</label>
                <textarea
                  className="FormControl"
                  rows={3}
                  maxlength={5000}
                  value={this.form.plan_welcome_dm}
                  oninput={(e: InputEvent) => (this.form.plan_welcome_dm = (e.target as HTMLTextAreaElement).value)}
                />
                <p className="helpText">{this.t('welcome_dm_hint', this.tokenVars())}</p>
              </div>
            </fieldset>

            <div className="Form-group">
              <label className="MarketplaceToggle">
                <input
                  type="checkbox"
                  checked={this.form.active}
                  onchange={(e: Event) => (this.form.active = (e.target as HTMLInputElement).checked)}
                />
                <span className="MarketplaceToggle-track" />
                <span className="MarketplaceToggle-label">
                  {this.t('form_active')}
                  <small>{this.t('form_active_hint')}</small>
                </span>
              </label>
            </div>
          </div>
        </div>
        <div className="MpAdminModal-footer">
          <Button className="Button" onclick={() => this.hide()}>
            {this.t('cancel') || 'Cancelar'}
          </Button>
          <Button
            className="Button Button--primary"
            icon="fas fa-check"
            loading={this.saving}
            disabled={!this.form.name.trim()}
            onclick={() => this.save()}
          >
            {this.t('form_save')}
          </Button>
        </div>
      </div>
    );
  }

  onsubmit(e: Event) {
    e.preventDefault();
    this.save();
  }

  async save() {
    if (this.saving || !this.form.name.trim()) return;
    this.saving = true;
    m.redraw();

    const payload = {
      name: this.form.name.trim(),
      type: 'digital',
      visibility: 'public',
      is_plan: true,
      price: this.form.price,
      price_yearly: this.form.price_yearly,
      billing_cycle: this.form.billing_cycle,
      description: this.form.description,
      features: this.form.features,
      // Migramos o single legado para a lista; zera grants_group_id para nao
      // conceder o grupo duas vezes pela mesma fonte.
      grants_group_id: null,
      plan_group_ids: this.form.plan_group_ids,
      plan_webhook_url: this.form.plan_webhook_url,
      plan_webhook_secret: this.form.plan_webhook_secret,
      plan_webhook_events: this.form.plan_webhook_events,
      plan_notify: this.form.plan_notify,
      plan_notify_admin: this.form.plan_notify_admin,
      plan_email_subject: this.form.plan_email_subject,
      plan_email_body: this.form.plan_email_body,
      plan_expiry_reminder_days: this.form.plan_expiry_reminder_days,
      plan_welcome_discussion: this.form.plan_welcome_discussion,
      plan_welcome_title: this.form.plan_welcome_title,
      plan_welcome_body: this.form.plan_welcome_body,
      plan_welcome_tag_id: this.form.plan_welcome_tag_id,
      plan_welcome_dm: this.form.plan_welcome_dm,
      plan_grants_product_ids: this.form.plan_grants_product_ids,
      plan_grants_bundle_id: this.form.plan_grants_bundle_id,
      active: this.form.active,
    };

    try {
      const id = this.attrs.plan?.id;
      if (id) {
        await api('PATCH', `/marketplace/admin/products/${id}`, payload);
      } else {
        await api('POST', '/marketplace/admin/products', payload);
      }
      app.alerts.show({ type: 'success' }, this.t('saved'));
      this.attrs.onSaved();
      this.hide();
    } catch (e: any) {
      this.saving = false;
      m.redraw();
      app.alerts.show({ type: 'error' }, this.t('save_error'));
    }
  }
}
