import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import MpSkeleton from './MpSkeleton';
import { api } from '../../common/utils/api';
import { formatMoney } from '../../common/utils/currency';

declare const m: any;

const REDIRECT_SECONDS = 8;

export default class CheckoutSuccessPage extends Page {
  order: any = null;
  loading = true;
  polls = 0;
  redirectTimer: any = null;
  countdown = REDIRECT_SECONDS;
  redirectCancelled = false;
  removed = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpSuccess-body';
    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.success.title')));
    this.poll();
  }

  onremove(vnode: any) {
    super.onremove(vnode);
    this.removed = true;
    this.stopCountdown();
  }

  async poll() {
    if (this.removed) return;
    const id = m.route.param('id');
    // Stripe redireciona com ?session_id={CHECKOUT_SESSION_ID}; o backend
    // exige um destes (session_id, reference, ou ator dono) para liberar
    // o status — id sozinho é enumerable.
    const qs = new URLSearchParams(window.location.search);
    const params = new URLSearchParams();
    const sessionId = qs.get('session_id');
    const reference = qs.get('reference');
    if (sessionId) params.set('session_id', sessionId);
    if (reference) params.set('reference', reference);
    const qstr = params.toString();
    const url = qstr ? `/marketplace/checkout/${id}?${qstr}` : `/marketplace/checkout/${id}`;
    try {
      const r = await api('GET', url);
      this.order = r.data;
    } catch {
      /* ignore */
    } finally {
      this.loading = false;
      m.redraw();
    }
    if (this.order && this.order.payment_status === 'pending' && this.polls < 10) {
      this.polls++;
      setTimeout(() => this.poll(), 2500);
      return;
    }
    this.maybeStartCountdown();
  }

  getRedirectTarget(): string | null {
    const paid = this.order?.payment_status === 'paid';
    if (!paid) return null;
    const items = this.order?.items ?? [];
    const hasPackage = items.some((it: any) => it.package_name);
    const hasCourse = items.some((it: any) => it.product_type === 'course');
    const hasSubscription = items.some((it: any) => it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly');
    const hasDigital = items.some((it: any) => it.product_type === 'digital' && !it.package_name);
    if (hasPackage || (hasSubscription && items.some((it: any) => it.package_name))) {
      return app.route('marketplace.packages');
    }
    if (hasCourse) return app.route('marketplace.my_courses');
    if (hasDigital) return app.route('marketplace.downloads');
    return null;
  }

  maybeStartCountdown() {
    if (this.redirectTimer || this.redirectCancelled) return;
    const target = this.getRedirectTarget();
    if (!target) return;
    this.countdown = REDIRECT_SECONDS;
    this.redirectTimer = setInterval(() => {
      this.countdown--;
      m.redraw();
      if (this.countdown <= 0) {
        this.stopCountdown();
        m.route.set(target);
      }
    }, 1000);
  }

  stopCountdown() {
    if (this.redirectTimer) {
      clearInterval(this.redirectTimer);
      this.redirectTimer = null;
    }
  }

  cancelRedirect() {
    this.redirectCancelled = true;
    this.stopCountdown();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.' + k, vars);
  }

  view() {
    if (this.loading) {
      return (
        <div className="MpSuccess">
          {MpNavHelper()}
          <MpSkeleton variant="detail" />
        </div>
      );
    }
    if (!this.order) {
      return (
        <div className="MpSuccess">
          {MpNavHelper()}
          <div className="MpSuccess-card MpSuccess-card--notfound">
            <i className="fas fa-exclamation-triangle" />
            <h1>{this.t('success.not_found')}</h1>
          </div>
        </div>
      );
    }

    const paid = this.order.payment_status === 'paid';
    const items = this.order.items ?? [];
    const hasDigital = items.some((it: any) => it.product_type === 'digital' && !it.package_name);
    const hasPackage = items.some((it: any) => it.package_name);
    const hasCourse = items.some((it: any) => it.product_type === 'course');
    // Serviços com ativação MANUAL — destacados separadamente para deixar
    // claro ao cliente que NÃO é automático (vai esperar o admin processar).
    // Filtro só por flag manual_activation (já vem true só pra serviços
    // configurados como manual no backend); evita falsos negativos por
    // product_type snapshot defasado.
    const manualServices = items.filter((it: any) => Boolean(it.manual_activation));
    const autoServices = items.filter((it: any) => it.product_type === 'service' && !it.manual_activation);
    // Assinaturas: mostra o card "active" só pras que NÃO são manuais.
    // Para assinatura+manual, o card de manual já cobre o aviso e o card
    // verde de "active" iria contradizer (ainda não está realmente liberado).
    const subItems = items.filter((it: any) => (it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly') && !it.manual_activation);
    const hasSubscription = subItems.length > 0;

    return (
      <div className="MpSuccess">
        {MpNavHelper()}
        {this.renderHero(paid)}

        {paid && (
          <div className="MpSuccess-steps">
            {hasPackage && this.renderStepComposer(items)}
            {hasCourse && this.renderStepCourse(items)}
            {hasDigital && this.renderStepDownloads(items)}
            {manualServices.length > 0 && this.renderStepManualService(manualServices)}
            {autoServices.length > 0 && this.renderStepService(autoServices)}
            {hasSubscription && this.renderStepSubscription(subItems)}
          </div>
        )}

        {!paid && this.renderPending()}

        {this.renderActions(paid, hasPackage, hasDigital, autoServices.length > 0 || manualServices.length > 0)}
      </div>
    );
  }

  renderHero(paid: boolean) {
    const redirecting = this.getRedirectTarget() && this.redirectTimer && !this.redirectCancelled;
    const pct = redirecting ? (this.countdown / REDIRECT_SECONDS) * 100 : 0;

    return (
      <header className={`MpSuccess-hero ${paid ? 'is-paid' : 'is-pending'}`}>
        <div className="MpSuccess-heroIcon">
          <i className={`fas ${paid ? 'fa-check' : 'fa-hourglass-half'}`} />
        </div>
        <h1 className="MpSuccess-heroTitle">{paid ? this.t('success.paid_title') : this.t('success.pending_title')}</h1>
        <p className="MpSuccess-heroSub">
          {paid
            ? this.t('success.paid_sub') || 'Pedido confirmado. Veja abaixo os próximos passos.'
            : this.t('success.pending_sub') || 'Aguardando confirmação de pagamento…'}
        </p>

        <div className="MpSuccess-meta">
          <div className="MpSuccess-metaItem">
            <span className="label">{this.t('success.reference')}</span>
            <strong>{this.order.reference}</strong>
          </div>
          <div className="MpSuccess-metaItem">
            <span className="label">{this.t('cart.total')}</span>
            <strong>{formatMoney(this.order.total)}</strong>
          </div>
        </div>

        {redirecting && (
          <div className="MpSuccess-redirect">
            <div className="MpSuccess-redirect-bar">
              <span style={{ width: pct + '%' }} />
            </div>
            <div className="MpSuccess-redirect-text">
              <i className="fas fa-arrow-right" />
              {this.t('success.redirecting_generic', { count: this.countdown }) || `Redirecionando em ${this.countdown}s…`}
              <button type="button" className="MpBtn MpBtn--ghost MpBtn--small" onclick={() => this.cancelRedirect()}>
                {this.t('success.cancel_redirect') || 'Cancelar'}
              </button>
            </div>
          </div>
        )}
      </header>
    );
  }

  // ── Card de próximo passo: Composer
  renderStepComposer(items: any[]) {
    const pkgItems = items.filter((it: any) => it.package_name);
    return (
      <section className="MpSuccess-step MpSuccess-step--composer">
        <div className="MpSuccess-step-icon">
          <i className="fab fa-php" />
        </div>
        <div className="MpSuccess-step-body">
          <h3>{this.t('success.step_composer_title') || 'Pacotes Composer'}</h3>
          <p>{this.t('success.step_composer_hint') || 'Configure o repositório Composer no seu Flarum e instale com composer require.'}</p>
          <ul className="MpSuccess-step-list">
            {pkgItems.map((it: any) => (
              <li key={it.id}>
                <code>{it.package_name}</code>
              </li>
            ))}
          </ul>
          <a href={app.route('marketplace.packages')} config={m.route.link} className="MpBtn MpBtn--primary" onclick={() => this.stopCountdown()}>
            <i className="fas fa-arrow-right" /> {this.t('success.go_packages')}
          </a>
        </div>
      </section>
    );
  }

  // ── Card de próximo passo: Curso
  renderStepCourse(items: any[]) {
    const cItems = items.filter((it: any) => it.product_type === 'course');
    return (
      <section className="MpSuccess-step MpSuccess-step--course">
        <div className="MpSuccess-step-icon">
          <i className="fas fa-graduation-cap" />
        </div>
        <div className="MpSuccess-step-body">
          <h3>{this.t('success.step_course_title') || 'Seus cursos'}</h3>
          <p>{this.t('success.step_course_hint') || 'O acesso ao curso foi liberado. Comece a assistir agora.'}</p>
          <ul className="MpSuccess-step-list">
            {cItems.map((it: any) => (
              <li key={it.id}>
                <i className="fas fa-circle-play" /> {it.product_name}
              </li>
            ))}
          </ul>
          <a href={app.route('marketplace.my_courses')} config={m.route.link} className="MpBtn MpBtn--primary" onclick={() => this.stopCountdown()}>
            <i className="fas fa-arrow-right" /> {this.t('success.go_courses') || 'Acessar meus cursos'}
          </a>
        </div>
      </section>
    );
  }

  // ── Card de próximo passo: Downloads
  renderStepDownloads(items: any[]) {
    const dItems = items.filter((it: any) => it.product_type === 'digital' && !it.package_name);
    return (
      <section className="MpSuccess-step MpSuccess-step--downloads">
        <div className="MpSuccess-step-icon">
          <i className="fas fa-cloud-download-alt" />
        </div>
        <div className="MpSuccess-step-body">
          <h3>{this.t('success.step_downloads_title') || 'Downloads digitais'}</h3>
          <p>{this.t('success.step_downloads_hint') || 'Seus arquivos estão prontos para download. Baixe quando quiser.'}</p>
          <ul className="MpSuccess-step-list">
            {dItems.map((it: any) => (
              <li key={it.id}>
                <i className="fas fa-file-archive" /> {it.product_name}
              </li>
            ))}
          </ul>
          <a href={app.route('marketplace.downloads')} config={m.route.link} className="MpBtn MpBtn--primary" onclick={() => this.stopCountdown()}>
            <i className="fas fa-download" /> {this.t('success.go_downloads')}
          </a>
        </div>
      </section>
    );
  }

  // ── Card de próximo passo: Serviço com ATIVAÇÃO MANUAL
  // Diferente do Service automático: destaca claramente que precisa de
  // intervenção do admin, lista cada serviço por nome e informa o canal
  // (e-mail + área do pedido).
  renderStepManualService(items: any[]) {
    return (
      <section className="MpSuccess-step MpSuccess-step--manual">
        <div className="MpSuccess-step-icon">
          <i className="fas fa-bolt" />
        </div>
        <div className="MpSuccess-step-body">
          <h3>{this.t('success.step_manual_title') || 'Aguardando ativação manual'}</h3>
          <p>
            {items.length === 1
              ? this.t('success.step_manual_hint_one', { name: items[0].product_name }) ||
                `A ativação de "${items[0].product_name}" é manual e será processada pela nossa equipe em breve.`
              : this.t('success.step_manual_hint_many') ||
                'Os serviços abaixo precisam de ativação manual e serão processados pela nossa equipe em breve.'}
          </p>
          <ul className="MpSuccess-step-list">
            {items.map((it: any) => (
              <li key={it.id}>
                <i className="fas fa-clock" /> <strong>{it.product_name}</strong>
                <span className="MpChip MpChip--manual" style={{ marginLeft: 8 }}>
                  <i className="fas fa-bolt" /> {this.t('success.manual_chip') || 'Ativação manual'}
                </span>
              </li>
            ))}
          </ul>
          <div className="MpSuccess-step-note">
            <i className="fas fa-envelope" />
            <span>
              {this.t('success.step_manual_contact') ||
                'Você receberá um e-mail assim que a ativação for concluída, com todos os dados de acesso. Também pode acompanhar pela área do pedido.'}
            </span>
          </div>
          <a
            href={app.route('marketplace.order.detail', { id: this.order.id })}
            config={m.route.link}
            className="MpBtn MpBtn--outline"
            onclick={() => this.cancelRedirect()}
          >
            <i className="fas fa-receipt" /> {this.t('success.go_order') || 'Ver pedido'}
          </a>
        </div>
      </section>
    );
  }

  // ── Card de próximo passo: Service (SaaS) — SEM download nem Composer
  renderStepService(items: any[]) {
    const sItems = items;
    return (
      <section className="MpSuccess-step MpSuccess-step--service">
        <div className="MpSuccess-step-icon">
          <i className="fas fa-concierge-bell" />
        </div>
        <div className="MpSuccess-step-body">
          <h3>{this.t('success.step_service_title') || 'Serviços contratados'}</h3>
          <p>
            {this.t('success.step_service_hint') ||
              'Seu acesso foi ativado. Entraremos em contato pelo e-mail cadastrado com as instruções de acesso.'}
          </p>
          <ul className="MpSuccess-step-list">
            {sItems.map((it: any) => (
              <li key={it.id}>
                <i className="fas fa-circle-check" /> {it.product_name}
                {(it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly') && (
                  <span className="MpChip MpChip--sub" style={{ marginLeft: 6 }}>
                    <i className="fas fa-sync-alt" />{' '}
                    {it.billing_cycle === 'yearly' ? this.t('checkout.cycle_yearly') : this.t('checkout.cycle_monthly')}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="MpSuccess-step-note">
            <i className="fas fa-envelope" />
            <span>
              {this.t('success.step_service_contact') ||
                'Verifique seu e-mail em instantes. Se não receber em 10 minutos, entre em contato com o suporte.'}
            </span>
          </div>
        </div>
      </section>
    );
  }

  // ── Card de próximo passo: Subscription
  renderStepSubscription(items: any[]) {
    // Já recebe lista filtrada (sem manuais) em paid path; defesa em
    // profundidade caso algum caller passe a lista completa.
    const subItems = items.filter((it: any) => (it.billing_cycle === 'monthly' || it.billing_cycle === 'yearly') && !it.manual_activation);
    return (
      <section className="MpSuccess-step MpSuccess-step--sub">
        <div className="MpSuccess-step-icon">
          <i className="fas fa-sync-alt" />
        </div>
        <div className="MpSuccess-step-body">
          <h3>{this.t('success.step_sub_title') || 'Assinatura ativa'}</h3>
          <p>{this.t('success.step_sub_hint') || 'Você pode gerenciar sua assinatura a qualquer momento em Minhas assinaturas.'}</p>
          <ul className="MpSuccess-step-list">
            {subItems.map((it: any) => (
              <li key={it.id}>
                <i className="fas fa-circle-check" /> {it.product_name} —{' '}
                <em>{it.billing_cycle === 'yearly' ? this.t('checkout.cycle_yearly') : this.t('checkout.cycle_monthly')}</em>
              </li>
            ))}
          </ul>
          <a
            href={app.route('marketplace.subscriptions')}
            config={m.route.link}
            className="MpBtn MpBtn--outline"
            onclick={() => this.stopCountdown()}
          >
            <i className="fas fa-cog" /> {this.t('success.go_subscriptions') || 'Gerenciar assinaturas'}
          </a>
        </div>
      </section>
    );
  }

  renderPending() {
    return (
      <section className="MpSuccess-pending">
        <i className="fas fa-spinner fa-spin" />
        <div>
          <strong>{this.t('success.waiting_payment')}</strong>
          <p>{this.t('success.waiting_payment_hint') || 'Assim que o Stripe confirmar, seus itens serão liberados automaticamente.'}</p>
        </div>
      </section>
    );
  }

  renderActions(paid: boolean, hasPackage: boolean, hasDigital: boolean, hasService: boolean) {
    return (
      <footer className="MpSuccess-footer">
        <a href={app.route('marketplace.orders')} config={m.route.link} className="MpBtn MpBtn--outline" onclick={() => this.cancelRedirect()}>
          <i className="fas fa-list-ul" /> {this.t('success.view_orders')}
        </a>
        <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--ghost" onclick={() => this.cancelRedirect()}>
          {this.t('success.continue')} <i className="fas fa-arrow-right" />
        </a>
      </footer>
    );
  }
}
