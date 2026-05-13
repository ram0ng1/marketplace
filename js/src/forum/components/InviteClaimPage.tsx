import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';

declare const m: any;

/**
 * /invite/marketplace/:token
 *
 * Preview do convite + botão Aceitar. Estados:
 *  - guest: pede login antes do claim (link salvo p/ retornar)
 *  - available: mostra produto + botão "Aceitar convite"
 *  - already_claimed: avisa e linka direto pro produto
 *  - expired/exhausted/revoked: mostra erro amigável (sem botão)
 *  - 404: redireciona pro shop com alert
 */
export default class InviteClaimPage extends Page {
  invite: any = null;
  loading = true;
  claiming = false;
  notFound = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpInvitePage-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.invite.title') as any) || 'Convite');
    this.load();
  }

  async load() {
    const token = m.route.param('token');
    try {
      const r = await api('GET', `/marketplace/invites/${encodeURIComponent(token)}`);
      this.invite = r.data;
    } catch (e: any) {
      if (e?.status === 404) {
        this.notFound = true;
      }
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.invite.' + k, vars);
  }

  view() {
    return (
      <div className="container MpInvitePage">
        {MpNavHelper()}
        <div className="MpInvitePage-card">
          {this.loading ? <LoadingIndicator /> : this.renderContent()}
        </div>
      </div>
    );
  }

  renderContent() {
    if (this.notFound) {
      return (
        <div className="MpInvitePage-state MpInvitePage-state--error">
          <i className="fas fa-times-circle" />
          <h2>{this.t('not_found_title') || 'Convite inválido'}</h2>
          <p>{this.t('not_found_desc') || 'Esse link não existe ou foi removido. Verifique com quem te enviou.'}</p>
          <Button className="Button Button--primary" onclick={() => m.route.set('/')}>
            {this.t('back_home') || 'Voltar à página inicial'}
          </Button>
        </div>
      );
    }
    if (!this.invite) return null;

    const product = this.invite.product;
    const status: string = this.invite.status;
    const alreadyClaimed: boolean = !!this.invite.already_claimed;

    return (
      <div className="MpInvitePage-content">
        <div className="MpInvitePage-product">
          {product.image ? (
            <img
              src={app.forum.attribute('baseUrl') + '/assets/marketplace/' + product.image}
              alt={product.name}
            />
          ) : (
            <div className="MpInvitePage-productPlaceholder">
              <i className="fas fa-cube" />
            </div>
          )}
          <div>
            <span className="MarketplaceBadge MarketplaceBadge--private">
              <i className="fas fa-lock" /> {this.t('private_label') || 'Extensão privada'}
            </span>
            {this.invite.is_comp && (
              <span className="MarketplaceBadge MarketplaceBadge--available" style={{ marginLeft: 6 }}>
                <i className="fas fa-gift" /> {this.t('comp_badge') || 'Presente'}
              </span>
            )}
            {(this.invite.trial_days || 0) > 0 && !this.invite.is_comp && (
              <span className="MarketplaceBadge MarketplaceBadge--available" style={{ marginLeft: 6 }}>
                <i className="fas fa-clock" /> {(this.t('trial_badge', { days: this.invite.trial_days }) as any) || `Trial ${this.invite.trial_days} dias`}
              </span>
            )}
            <h1>{product.name}</h1>
            {product.package_name && (
              <code className="MpInvitePage-package">{product.package_name}</code>
            )}
            {product.description && (
              <p className="MpInvitePage-desc">
                {String(product.description).slice(0, 280)}
                {String(product.description).length > 280 ? '…' : ''}
              </p>
            )}
            {!product.is_free && !this.invite.is_comp && (this.invite.trial_days || 0) === 0 && (
              <div className="MpInvitePage-price">
                <strong>{formatMoney(product.price)}</strong>
                {product.is_subscription && (
                  <small>/{product.billing_cycle === 'yearly' ? 'ano' : 'mês'}</small>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="MpInvitePage-actions">
          {this.renderState(status, alreadyClaimed, product)}
        </div>
      </div>
    );
  }

  renderState(status: string, alreadyClaimed: boolean, product: any) {
    if (alreadyClaimed) {
      return (
        <>
          <p className="MpInvitePage-msg MpInvitePage-msg--info">
            <i className="fas fa-check-circle" />
            {this.t('already_claimed') || 'Você já tem acesso a esta extensão.'}
          </p>
          <Button className="Button Button--primary" onclick={() => this.safeNavigate(product.url)}>
            <i className="fas fa-arrow-right" /> {this.t('go_to_product') || 'Ir para a extensão'}
          </Button>
        </>
      );
    }

    if (status === 'expired') {
      return this.renderError(this.t('expired_title') || 'Convite expirado',
        this.t('expired_desc') || 'A janela de validade deste convite já passou.');
    }
    if (status === 'exhausted') {
      return this.renderError(this.t('exhausted_title') || 'Convite esgotado',
        this.t('exhausted_desc') || 'Esse convite já foi usado o número máximo de vezes.');
    }
    if (status === 'revoked') {
      return this.renderError(this.t('revoked_title') || 'Convite revogado',
        this.t('revoked_desc') || 'Esse convite foi revogado pelo administrador.');
    }

    // available
    const isGuest = app.session.user == null;
    if (isGuest) {
      return (
        <>
          <p className="MpInvitePage-msg">
            {this.t('login_required') || 'Faça login ou crie uma conta para aceitar este convite.'}
          </p>
          <div className="MpInvitePage-buttonRow">
            <Button
              className="Button Button--primary"
              onclick={() => app.modal.show(() => import('flarum/forum/components/LogInModal'))}
            >
              <i className="fas fa-sign-in-alt" /> {this.t('login') || 'Entrar'}
            </Button>
            <Button
              className="Button"
              onclick={() => app.modal.show(() => import('flarum/forum/components/SignUpModal'))}
            >
              <i className="fas fa-user-plus" /> {this.t('signup') || 'Criar conta'}
            </Button>
          </div>
        </>
      );
    }

    // Mensagem ramifica conforme as flags do invite + preço:
    //   - comp:        presentear (Order $0 vitalícia)
    //   - trial_days:  Order $0 com licença que expira em N dias
    //   - free:        produto gratuito (Order $0 normal)
    //   - paid:        permissão pra comprar (sem Order ainda)
    const isComp  = !!this.invite.is_comp;
    const trial   = (this.invite.trial_days || 0) > 0;
    const isFree  = !!product.is_free;

    let explainKey: string;
    let acceptKey: string;
    let fallbackExplain: string;
    let fallbackAccept: string;

    if (isComp) {
      explainKey = 'accept_explain_comp';
      acceptKey  = 'accept_comp';
      fallbackExplain = 'Você foi presenteado com esta extensão. Ao aceitar, ela é liberada gratuitamente para você — sem cobrança.';
      fallbackAccept  = 'Aceitar presente';
    } else if (trial) {
      const days = this.invite.trial_days;
      explainKey = 'accept_explain_trial';
      acceptKey  = 'accept_trial';
      fallbackExplain = `Você ganhou ${days} dia(s) de teste gratuito desta extensão. Após o período, será necessário comprar para continuar usando.`;
      fallbackAccept  = `Iniciar teste de ${days} dia(s)`;
    } else if (isFree) {
      explainKey = 'accept_explain_free';
      acceptKey  = 'accept_free';
      fallbackExplain = 'Ao aceitar, você ganha acesso à extensão imediatamente — uma licença será criada para você sem custo.';
      fallbackAccept  = 'Aceitar convite';
    } else {
      explainKey = 'accept_explain_paid';
      acceptKey  = 'accept_paid';
      fallbackExplain = 'Você foi convidado a adquirir esta extensão privada. Ao aceitar, você desbloqueia o acesso para concluir a compra pelo fluxo normal.';
      fallbackAccept  = 'Aceitar e ir para o checkout';
    }

    return (
      <>
        <p className="MpInvitePage-msg">
          {this.t(explainKey, { days: this.invite.trial_days }) || fallbackExplain}
        </p>
        <Button
          className="Button Button--primary Button--block"
          loading={this.claiming}
          onclick={() => this.claim()}
        >
          <i className={isComp ? 'fas fa-gift' : trial ? 'fas fa-clock' : 'fas fa-check'} />{' '}
          {this.t(acceptKey, { days: this.invite.trial_days }) || fallbackAccept}
        </Button>
      </>
    );
  }

  renderError(title: string, desc: string) {
    return (
      <div className="MpInvitePage-state MpInvitePage-state--error">
        <i className="fas fa-exclamation-triangle" />
        <h2>{title}</h2>
        <p>{desc}</p>
      </div>
    );
  }

  // Bloqueia `javascript:`/`data:` vindo da API: backend hoje constrói URLs
  // same-origin via Config::url(), mas o sink window.location.href executaria
  // qualquer scheme. Se algo escapar do invariante, cai pro home.
  safeNavigate(url: string) {
    let baseOrigin = window.location.origin;
    try {
      const base = new URL(app.forum.attribute('baseUrl') || window.location.origin);
      baseOrigin = base.origin;
      const target = new URL(String(url ?? ''), base);
      if ((target.protocol === 'http:' || target.protocol === 'https:') && target.origin === base.origin) {
        window.location.href = target.href;
        return;
      }
    } catch {}
    window.location.href = baseOrigin + '/';
  }

  async claim() {
    if (this.claiming) return;
    this.claiming = true;
    try {
      const token = m.route.param('token');
      const r = await api('POST', `/marketplace/invites/${encodeURIComponent(token)}/claim`);
      const mode = r.data.mode;
      let msg: string;
      if (r.data.duplicate) {
        msg = (r.data.already_purchased
          ? this.t('claimed_already_purchased')
          : this.t('claimed_duplicate')) || 'Você já tinha acesso — abrindo a extensão.';
      } else if (mode === 'comp') {
        msg = (this.t('claimed_comp') as string)
          || 'Presente recebido! Acesso vitalício liberado.';
      } else if (mode === 'trial') {
        msg = (this.t('claimed_trial') as string)
          || 'Trial iniciado! Aproveite o período de teste.';
      } else if (mode === 'paid') {
        msg = (this.t('claimed_paid') as string)
          || 'Convite aceito! Você já pode comprar a extensão.';
      } else {
        msg = (this.t('claimed_free') as string)
          || 'Convite aceito! Acesso liberado.';
      }
      app.alerts.show({ type: 'success' }, msg);
      // Hard redirect: garante que SPA recarregue session/orders e o produto
      // já apareça em /my/* e na nav.
      this.safeNavigate(r.data.redirect);
    } catch (e: any) {
      const code = e?.response?.error || 'claim_failed';
      const msgKey = 'error_' + code;
      const fallback: Record<string, string> = {
        expired:             'Convite expirado.',
        exhausted:           'Convite esgotado.',
        revoked:             'Convite revogado.',
        not_found:           'Convite não encontrado.',
        product_unavailable: 'Produto indisponível.',
        claim_failed:        'Não foi possível aceitar o convite. Tente novamente.',
      };
      app.alerts.show({ type: 'error' }, this.t(msgKey) || fallback[code] || fallback.claim_failed);
      // Recarrega o preview pra refletir o estado novo (ex: status virou exhausted)
      this.load();
    } finally {
      this.claiming = false;
      m.redraw();
    }
  }
}
