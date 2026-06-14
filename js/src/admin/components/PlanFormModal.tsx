import app from 'flarum/admin/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import type Mithril from 'mithril';
import { api } from '../../common/utils/api';

declare const m: any;

type BillingCycle = 'one_time' | 'monthly' | 'yearly';

interface Attrs extends IInternalModalAttrs {
  plan: any | null;
  onSaved: () => void;
}

/**
 * Modal dedicado de plano (tier) — enxuto e independente do ProductFormModal.
 * Um plano e um produto digital que concede um grupo do Flarum e/ou dispara um
 * webhook. So expoe os campos do plano: nome, preco, ciclo, descricao,
 * beneficios, grupo concedido, webhook e ativo.
 */
export default class PlanFormModal extends Modal<Attrs> {
  form = {
    name: '',
    price: 0,
    price_yearly: null as number | null,
    billing_cycle: 'monthly' as BillingCycle,
    description: '',
    features: '',
    grants_group_id: null as number | null,
    plan_webhook_url: '',
    plan_notify: false,
    plan_notify_admin: false,
    plan_email_subject: '',
    plan_email_body: '',
    active: true,
  };
  groups: Array<{ id: number; nameSingular: string }> = [];
  saving = false;

  oninit(vnode: Mithril.Vnode<Attrs, this>) {
    super.oninit(vnode);
    const p = this.attrs.plan;
    if (p) {
      this.form = {
        name: p.name || '',
        price: Number(p.price) || 0,
        price_yearly: p.price_yearly != null && p.price_yearly !== '' ? Number(p.price_yearly) : null,
        billing_cycle: (['one_time', 'monthly', 'yearly'].includes(p.billing_cycle) ? p.billing_cycle : 'monthly') as BillingCycle,
        description: p.description || '',
        features: p.features || '',
        grants_group_id: p.grants_group_id ? Number(p.grants_group_id) : null,
        plan_webhook_url: p.plan_webhook_url || '',
        plan_notify: !!p.plan_notify,
        plan_notify_admin: !!p.plan_notify_admin,
        plan_email_subject: p.plan_email_subject || '',
        plan_email_body: p.plan_email_body || '',
        active: p.active === undefined ? true : !!p.active,
      };
    }
    this.loadGroups();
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

  t(k: string) {
    return app.translator.trans('ramon-marketplace.admin.plans.' + k);
  }

  className() {
    return 'Modal--medium PlanFormModal';
  }

  title() {
    return this.attrs.plan ? this.t('edit') : this.t('new');
  }

  content() {
    return (
      <div className="Modal-body">
        <div className="Form">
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
            <label>{this.t('form_group')}</label>
            <select
              className="FormControl"
              value={String(this.form.grants_group_id ?? '')}
              onchange={(e: Event) => {
                const v = (e.target as HTMLSelectElement).value;
                this.form.grants_group_id = v ? Number(v) : null;
              }}
            >
              {[
                <option key="__none" value="">
                  {this.t('plan_no_group')}
                </option>,
                ...this.groups.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.nameSingular}
                  </option>
                )),
              ]}
            </select>
          </div>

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

          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.form.plan_notify}
                onchange={(e: Event) => (this.form.plan_notify = (e.target as HTMLInputElement).checked)}
              />{' '}
              {this.t('notify_label')}
            </label>
            <p className="helpText">{this.t('notify_hint')}</p>
          </div>

          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.form.plan_notify_admin}
                onchange={(e: Event) => (this.form.plan_notify_admin = (e.target as HTMLInputElement).checked)}
              />{' '}
              {this.t('notify_admin_label')}
            </label>
            <p className="helpText">{this.t('notify_admin_hint')}</p>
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
              <p className="helpText">{this.t('email_hint')}</p>
            </div>
          </fieldset>

          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.form.active}
                onchange={(e: Event) => (this.form.active = (e.target as HTMLInputElement).checked)}
              />{' '}
              {this.t('form_active')}
            </label>
          </div>

          <div className="Form-group">
            <Button className="Button Button--primary" loading={this.saving} disabled={!this.form.name.trim()} onclick={() => this.save()}>
              {this.t('form_save')}
            </Button>
          </div>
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
      grants_group_id: this.form.grants_group_id,
      plan_webhook_url: this.form.plan_webhook_url,
      plan_notify: this.form.plan_notify,
      plan_notify_admin: this.form.plan_notify_admin,
      plan_email_subject: this.form.plan_email_subject,
      plan_email_body: this.form.plan_email_body,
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
