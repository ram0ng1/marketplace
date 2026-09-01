import app from 'flarum/admin/app';
import { copyValue } from '../../common/utils/clipboard';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';

interface Attrs extends IInternalModalAttrs {
  product: any;
}

type TabKey = 'invites' | 'grant';

/**
 * Gerencia acesso a um produto privado:
 *  - Convites: gera/lista/revoga invite links shareable.
 *  - Grant direto: libera acesso instantâneo a um Flarum user (cria
 *    Order $0 com payment_method='grant'; o user já vê o produto, ganha
 *    license_key e composer require funciona).
 *
 * "Acessos" (lista de quem possui licença) reusa LicensesView com filtro
 * por produto — sem duplicar UI aqui.
 */
export default class ProductInvitesModal extends Modal<Attrs> {
  invites: any[] = [];
  loading = true;
  creating = false;
  granting = false;
  activeTab: TabKey = 'invites';

  // Form: novo convite
  formMaxUses = 1;
  formExpiresAt = '';
  formNote = '';
  formComp = false;
  formTrialDays = 0;

  // Form: grant direto
  grantUsername = '';
  grantComp = false;
  grantTrialDays = 0;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.load();
  }

  className() {
    return 'Modal--large MpAdminModal MpAdminModal--lg MarketplaceProductInvitesModal';
  }

  title() {
    const t = app.translator.trans('ramon-marketplace.admin.invites.title');
    return (t as any) || `Convites - ${this.attrs.product.name}`;
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.admin.invites.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await api('GET', `/marketplace/admin/products/${this.attrs.product.id}/invites`);
      this.invites = r.data || [];
    } catch (e) {
      this.invites = [];
    }
    this.loading = false;
    m.redraw();
  }

  content() {
    return (
      <div className="MpAdminModal-inner">
        <div className="Modal-body">
          <div className="MarketplaceProductInvitesModal-tabs">
            <button type="button" class={this.activeTab === 'invites' ? 'active' : ''} onclick={() => (this.activeTab = 'invites')}>
              <i className="fas fa-link" /> {this.t('tab_invites') || 'Links de convite'}
            </button>
            <button type="button" class={this.activeTab === 'grant' ? 'active' : ''} onclick={() => (this.activeTab = 'grant')}>
              <i className="fas fa-user-plus" /> {this.t('tab_grant') || 'Liberar usuário direto'}
            </button>
          </div>
          {this.activeTab === 'invites' ? this.renderInvites() : this.renderGrant()}
        </div>
        <div className="MpAdminModal-footer">
          <Button className="Button" onclick={() => this.hide()}>
            {this.t('close') || 'Fechar'}
          </Button>
        </div>
      </div>
    );
  }

  renderInvites() {
    const isFreeProduct = !!this.attrs.product?.is_open_source || Number(this.attrs.product?.price ?? 0) === 0;
    return (
      <div>
        <div className="MarketplaceProductInvitesModal-newRow">
          <div className="Form-group">
            <label>{this.t('max_uses') || 'Máx. usos'}</label>
            <input
              type="number"
              min="0"
              className="FormControl"
              value={this.formMaxUses}
              oninput={(e: InputEvent) => (this.formMaxUses = Number((e.target as HTMLInputElement).value))}
            />
            <small className="helpText">{this.t('max_uses_hint') || '0 = ilimitado'}</small>
          </div>
          <div className="Form-group">
            <label>{this.t('expires_at') || 'Expira em'}</label>
            <input
              type="datetime-local"
              className="FormControl"
              value={this.formExpiresAt}
              oninput={(e: InputEvent) => (this.formExpiresAt = (e.target as HTMLInputElement).value)}
            />
          </div>
          <div className="Form-group">
            <label>{this.t('note') || 'Observação'}</label>
            <input
              className="FormControl"
              placeholder={(this.t('note_placeholder') as any) || 'Ex: Cliente Acme'}
              value={this.formNote}
              oninput={(e: InputEvent) => (this.formNote = (e.target as HTMLInputElement).value)}
            />
          </div>
          <div className="Form-group" style={{ alignSelf: 'flex-end' }}>
            <Button className="Button Button--primary" loading={this.creating} onclick={() => this.createInvite()}>
              <i className="fas fa-plus" /> {this.t('create') || 'Gerar convite'}
            </Button>
          </div>
        </div>

        {/* Comp + trial só fazem sentido pra produto pago. Em grátis, claim
            já cria Order $0 normalmente — esses controles ficariam confusos. */}
        {!isFreeProduct && (
          <div className="MarketplaceProductInvitesModal-modeRow">
            <label className="MarketplaceProductInvitesModal-modeOpt">
              <input
                type="checkbox"
                checked={this.formComp}
                onchange={(e: Event) => {
                  this.formComp = (e.target as HTMLInputElement).checked;
                  if (this.formComp) this.formTrialDays = 0; // exclusivos
                }}
              />
              <div>
                <strong>{this.t('comp_label') || 'Presentear'}</strong>
                <small>{this.t('comp_hint') || 'Cria pedido $0 mesmo sendo pago - cliente recebe licença vitalícia de graça.'}</small>
              </div>
            </label>
            <div className="MarketplaceProductInvitesModal-trialField">
              <label>{this.t('trial_days') || 'Dias de teste'}</label>
              <input
                type="number"
                min="0"
                max="365"
                className="FormControl"
                value={this.formTrialDays}
                disabled={this.formComp}
                oninput={(e: InputEvent) => (this.formTrialDays = Math.max(0, Math.min(365, Number((e.target as HTMLInputElement).value) || 0)))}
              />
              <small className="helpText">
                {this.t('trial_days_hint') || '0 = sem trial. >0: pedido $0 com licença que expira em N dias; cliente decide comprar depois.'}
              </small>
            </div>
          </div>
        )}

        {this.loading ? (
          <LoadingIndicator />
        ) : this.invites.length === 0 ? (
          <p style={{ color: 'var(--mp-muted)', textAlign: 'center', padding: 24 }}>{this.t('empty') || 'Nenhum convite gerado ainda.'}</p>
        ) : (
          <table className="MarketplaceAdmin-table">
            <thead>
              <tr>
                <th>{this.t('col_url') || 'URL'}</th>
                <th>{this.t('col_mode') || 'Modo'}</th>
                <th>{this.t('col_status') || 'Status'}</th>
                <th>{this.t('col_uses') || 'Usos'}</th>
                <th>{this.t('col_expires') || 'Expira'}</th>
                <th>{this.t('col_note') || 'Obs.'}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>{this.invites.map((i) => this.renderInviteRow(i))}</tbody>
          </table>
        )}
      </div>
    );
  }

  renderInviteRow(i: any) {
    const statusLabel: Record<string, string> = {
      available: (this.t('status_available') as unknown as string) || 'Ativo',
      expired: (this.t('status_expired') as unknown as string) || 'Expirado',
      exhausted: (this.t('status_exhausted') as unknown as string) || 'Esgotado',
      revoked: (this.t('status_revoked') as unknown as string) || 'Revogado',
    };
    const usesLabel = i.max_uses === 0 ? `${i.used_count} / ∞` : `${i.used_count} / ${i.max_uses}`;

    // Modo do invite: comp ganha de trial; ambos sobrepõem o preço.
    let modeBadge: any = null;
    if (i.comp) {
      modeBadge = (
        <span className="MarketplaceBadge MarketplaceBadge--private">
          <i className="fas fa-gift" /> {this.t('mode_comp') || 'Presente'}
        </span>
      );
    } else if ((i.trial_days || 0) > 0) {
      modeBadge = (
        <span className="MarketplaceBadge MarketplaceBadge--available">
          <i className="fas fa-clock" /> {(this.t('mode_trial', { days: i.trial_days }) as any) || `Trial ${i.trial_days}d`}
        </span>
      );
    } else {
      modeBadge = <span className="MarketplaceBadge MarketplaceBadge--disabled">{this.t('mode_normal') || 'Normal'}</span>;
    }

    return (
      <tr key={i.id}>
        <td style={{ maxWidth: 280 }}>
          {i.url ? (
            <code style={{ fontSize: 11, wordBreak: 'break-all' }}>{i.url}</code>
          ) : (
            <span style={{ fontSize: 11, color: 'var(--mp-muted)' }}>—</span>
          )}
        </td>
        <td>{modeBadge}</td>
        <td>
          <span className={'MarketplaceBadge MarketplaceBadge--' + i.status}>{statusLabel[i.status] || i.status}</span>
        </td>
        <td>{usesLabel}</td>
        <td>{i.expires_at ? new Date(i.expires_at).toLocaleString() : '-'}</td>
        <td>{i.note || '-'}</td>
        <td style={{ textAlign: 'right' }}>
          {i.url && (
            <Button
              className="Button Button--icon"
              icon="fas fa-copy"
              title={(this.t('copy') as unknown as string) || 'Copiar URL'}
              onclick={async () => {
                const ok = await copyValue(i.url);
                app.alerts.show(
                  { type: ok ? 'success' : 'error' },
                  ok ? this.t('copied') || 'URL copiada' : this.t('copy_refused') || 'Nada copiado: URL inválida.'
                );
              }}
            />
          )}
          {i.status !== 'revoked' && (
            <Button
              className="Button Button--icon"
              icon="fas fa-ban"
              title={(this.t('revoke') as unknown as string) || 'Revogar'}
              onclick={() => this.revokeInvite(i.id)}
            />
          )}
        </td>
      </tr>
    );
  }

  renderGrant() {
    // Hint depende do produto:
    //  - Grátis: cria Order $0 imediato (acesso de cortesia)
    //  - Pago: só registra permissão; cliente compra normal
    const isFree = !!this.attrs.product?.is_open_source || Number(this.attrs.product?.price ?? 0) === 0;
    const hint = isFree
      ? this.t('grant_hint_free') || 'Produto gratuito: o usuário recebe um pedido de cortesia ($0) com licença ativa imediatamente.'
      : this.t('grant_hint_paid') ||
        'Produto pago: o usuário ganha permissão de visualizar e comprar (não recebe de graça). Use "Convite link" se preferir gerar um link compartilhável.';
    return (
      <div className="MarketplaceProductInvitesModal-grant">
        <p className="helpText">{hint}</p>
        <div className="Form-group">
          <label>{this.t('grant_user') || 'Usuário (username ou email)'}</label>
          <input
            className="FormControl"
            value={this.grantUsername}
            placeholder={(this.t('grant_user_placeholder') as any) || 'Ex: cliente-acme'}
            oninput={(e: InputEvent) => (this.grantUsername = (e.target as HTMLInputElement).value)}
          />
        </div>

        {/* Modo: comp/trial só pra produto pago. Em grátis, grant = Order $0 normal. */}
        {!isFree && (
          <div className="MarketplaceProductInvitesModal-modeRow">
            <label className="MarketplaceProductInvitesModal-modeOpt">
              <input
                type="checkbox"
                checked={this.grantComp}
                onchange={(e: Event) => {
                  this.grantComp = (e.target as HTMLInputElement).checked;
                  if (this.grantComp) this.grantTrialDays = 0;
                }}
              />
              <div>
                <strong>{this.t('comp_label') || 'Presentear'}</strong>
                <small>{this.t('comp_hint_grant') || 'Pedido $0 mesmo sendo pago - licença vitalícia.'}</small>
              </div>
            </label>
            <div className="MarketplaceProductInvitesModal-trialField">
              <label>{this.t('trial_days') || 'Dias de teste'}</label>
              <input
                type="number"
                min="0"
                max="365"
                className="FormControl"
                value={this.grantTrialDays}
                disabled={this.grantComp}
                oninput={(e: InputEvent) => (this.grantTrialDays = Math.max(0, Math.min(365, Number((e.target as HTMLInputElement).value) || 0)))}
              />
            </div>
          </div>
        )}

        <Button className="Button Button--primary" loading={this.granting} disabled={!this.grantUsername.trim()} onclick={() => this.grant()}>
          <i className="fas fa-check" /> {this.t('grant_action') || 'Liberar acesso'}
        </Button>
      </div>
    );
  }

  async createInvite() {
    if (this.creating) return;
    this.creating = true;
    try {
      const body: any = {
        max_uses: this.formMaxUses,
        note: this.formNote,
        comp: this.formComp,
        trial_days: this.formComp ? 0 : this.formTrialDays,
      };
      if (this.formExpiresAt) body.expires_at = this.formExpiresAt;
      const r = await api('POST', `/marketplace/admin/products/${this.attrs.product.id}/invites`, body);
      this.invites.unshift(r.data);
      this.formNote = '';
      this.formExpiresAt = '';
      this.formComp = false;
      this.formTrialDays = 0;
      // Copia automático na criação — UX padrão de "share link" deixa o
      // admin pronto pra colar no canal de comunicação dele.
      await copyValue(r.data.url);
      app.alerts.show({ type: 'success' }, this.t('created_copied') || 'Convite gerado e URL copiada');
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, e?.response?.error || 'Erro');
    } finally {
      this.creating = false;
      m.redraw();
    }
  }

  async revokeInvite(id: number) {
    if (!confirm((this.t('revoke_confirm') as unknown as string) || 'Revogar este convite?')) return;
    try {
      await api('DELETE', `/marketplace/admin/products/${this.attrs.product.id}/invites/${id}`);
      const r = this.invites.find((x) => x.id === id);
      if (r) {
        r.status = 'revoked';
        r.revoked_at = new Date().toISOString();
      }
      app.alerts.show({ type: 'success' }, this.t('revoked') || 'Convite revogado');
      m.redraw();
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, e?.response?.error || 'Erro');
    }
  }

  async grant() {
    if (this.granting || !this.grantUsername.trim()) return;
    this.granting = true;
    try {
      const r = await api('POST', `/marketplace/admin/products/${this.attrs.product.id}/grants`, {
        username: this.grantUsername.trim(),
        comp: this.grantComp,
        trial_days: this.grantComp ? 0 : this.grantTrialDays,
      });
      const mode = r.data.mode;
      let msg: string;
      if (r.data.duplicate) {
        msg = (this.t('grant_duplicate') as unknown as string) || `Usuário ${r.data.username} já tinha acesso.`;
      } else if (mode === 'comp') {
        msg = (this.t('grant_success_comp') as unknown as string) || `Extensão presenteada a ${r.data.username}.`;
      } else if (mode === 'trial') {
        msg = (this.t('grant_success_trial') as unknown as string) || `Trial liberado para ${r.data.username}.`;
      } else if (mode === 'paid') {
        msg = (this.t('grant_success_paid') as unknown as string) || `Permissão liberada - ${r.data.username} agora pode comprar.`;
      } else {
        msg = (this.t('grant_success_free') as unknown as string) || `Acesso entregue a ${r.data.username}.`;
      }
      app.alerts.show({ type: r.data.duplicate ? 'warning' : 'success' }, msg);
      this.grantUsername = '';
      this.grantComp = false;
      this.grantTrialDays = 0;
    } catch (e: any) {
      app.alerts.show({ type: 'error' }, e?.response?.error || 'Erro');
    } finally {
      this.granting = false;
      m.redraw();
    }
  }
}
