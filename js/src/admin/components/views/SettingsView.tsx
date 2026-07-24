import app from 'flarum/admin/app';
import Switch from 'flarum/common/components/Switch';
import { api } from '../../../common/utils/api';
import ConfirmModal from '../../../common/components/ConfirmModal';
import SigningKeyCard from '../SigningKeyCard';

declare const m: any;

interface Attrs {
  page: any;
}

const COMMON_TIMEZONES = [
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Fortaleza',
  'America/Recife',
  'America/Belem',
  'America/Cuiaba',
  'America/Porto_Velho',
  'America/Rio_Branco',
  'America/Noronha',
  'America/Argentina/Buenos_Aires',
  'America/Santiago',
  'America/Bogota',
  'America/Lima',
  'America/Mexico_City',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Anchorage',
  'America/Phoenix',
  'America/Toronto',
  'America/Vancouver',
  'America/Halifax',
  'America/St_Johns',
  'Europe/Lisbon',
  'Europe/London',
  'Europe/Madrid',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Rome',
  'Europe/Amsterdam',
  'Europe/Brussels',
  'Europe/Stockholm',
  'Europe/Oslo',
  'Europe/Helsinki',
  'Europe/Athens',
  'Europe/Moscow',
  'Europe/Istanbul',
  'Africa/Cairo',
  'Africa/Johannesburg',
  'Africa/Lagos',
  'Africa/Nairobi',
  'Africa/Casablanca',
  'Asia/Dubai',
  'Asia/Jerusalem',
  'Asia/Kolkata',
  'Asia/Bangkok',
  'Asia/Hong_Kong',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Asia/Manila',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Australia/Perth',
  'Pacific/Auckland',
  'UTC',
];

/**
 * Itens do menu do marketplace no fórum, na mesma ordem do submenu. A chave
 * casa com `navOn(key)` do forum/index.tsx; desligar adiciona a chave em
 * `marketplace.nav_disabled` (CSV).
 */
const NAV_ITEMS: Array<{ key: string; icon: string; label: string; important?: boolean }> = [
  { key: 'marketplace', icon: 'fas fa-th-large', label: 'nav_item_marketplace', important: true },
  { key: 'shop', icon: 'fas fa-store', label: 'nav_item_shop', important: true },
  { key: 'cart', icon: 'fas fa-shopping-cart', label: 'nav_item_cart', important: true },
  { key: 'orders', icon: 'fas fa-receipt', label: 'nav_item_orders', important: true },
  { key: 'downloads', icon: 'fas fa-download', label: 'nav_item_downloads' },
  { key: 'courses_store', icon: 'fas fa-graduation-cap', label: 'nav_item_courses' },
  { key: 'my_courses', icon: 'fas fa-play-circle', label: 'nav_item_my_courses' },
  { key: 'store', icon: 'fas fa-store-alt', label: 'nav_item_store' },
  { key: 'packages', icon: 'fab fa-php', label: 'nav_item_packages' },
  { key: 'subscriptions', icon: 'fas fa-sync-alt', label: 'nav_item_subscriptions' },
  { key: 'refunds', icon: 'fas fa-undo-alt', label: 'nav_item_refunds' },
];

export default class SettingsView {
  attrs!: Attrs;
  activeSection = 'group_store'; // seção aberta no layout de 2 colunas
  resyncing = false;
  initialShopPath = '';
  githubStatus: { configured: boolean; connected: boolean; login: string | null; webhook_secret?: string } | null = null;
  githubStatusLoaded = false;
  githubConnecting = false;
  groups: { id: number; name: string }[] = [];

  oninit(vnode: { attrs: Attrs }) {
    this.attrs = vnode.attrs;
    this.initialShopPath = String(app.forum?.attribute('marketplace_shop_path') || '/shop');
    this.loadGroups();
  }

  async loadGroups() {
    try {
      const groups = (await app.store.find('groups')) as unknown as any[];
      // Fora o guest (2): grupo premium só faz sentido para membros logados.
      this.groups = (groups || []).filter((g: any) => Number(g.id()) !== 2).map((g: any) => ({ id: Number(g.id()), name: g.nameSingular() }));
      m.redraw();
    } catch {
      this.groups = [];
    }
  }

  /** Select de grupo do Flarum ligado a um setting que guarda o ID ('' = nenhum). */
  groupSelect(key: string, label: any, noneLabel: any, hint?: any) {
    return (
      <div className="MpForm-field">
        <label>{label}</label>
        <select
          className="FormControl"
          value={this.setting(key)() || ''}
          onchange={(e: Event) => this.setting(key)((e.target as HTMLSelectElement).value)}
        >
          {[
            <option key="__none" value="">
              {noneLabel}
            </option>,
            ...this.groups.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            )),
          ]}
        </select>
        {hint ? <p className="MpForm-hint">{hint}</p> : null}
      </div>
    );
  }

  async loadGithubStatus() {
    this.githubStatusLoaded = true;
    try {
      const r = await api('GET', '/marketplace/admin/github/status');
      this.githubStatus = r.data;
    } catch {
      this.githubStatus = null;
    }
    m.redraw();
  }

  async rotateWebhookSecret() {
    const msg =
      (this.t('github_webhook_rotate_confirm') as unknown as string) ||
      'Gerar um novo secret? Os webhooks já configurados nos repositórios precisarão ser atualizados com o novo secret.';
    if (!confirm(msg)) return;
    try {
      const r = await api('POST', '/marketplace/admin/github/webhook-secret');
      if (this.githubStatus && r?.data?.webhook_secret) this.githubStatus.webhook_secret = r.data.webhook_secret;
      app.alerts.show({ type: 'success' }, this.t('github_webhook_rotated') || 'Secret rotacionado.');
    } catch {
      app.alerts.show({ type: 'error' }, this.t('github_webhook_rotate_failed') || 'Não foi possível rotacionar.');
    }
    m.redraw();
  }

  async connectGithub() {
    this.githubConnecting = true;
    m.redraw();
    try {
      const r = await api('GET', '/marketplace/admin/github/authorize');
      if (r?.data?.url) {
        window.location.href = r.data.url;
        return;
      }
    } catch (e: any) {
      const code = e?.response?.error || 'github_connect_failed';
      app.alerts.show({ type: 'error' }, app.translator.trans('ramon-marketplace.admin.settings.' + code, { fallback: 'Falha ao conectar.' }));
    }
    this.githubConnecting = false;
    m.redraw();
  }

  async disconnectGithub() {
    try {
      await api('POST', '/marketplace/admin/github/disconnect');
      this.githubStatus = { configured: this.githubStatus?.configured ?? false, connected: false, login: null };
      m.redraw();
    } catch {
      app.alerts.show({ type: 'error' }, 'Erro');
    }
  }

  ghT(k: string, fallback: string) {
    return (app.translator.trans('ramon-marketplace.admin.settings.' + k) as unknown as string) || fallback;
  }

  renderGithubConnection() {
    if (!this.githubStatusLoaded) this.loadGithubStatus();
    const s = this.githubStatus;

    if (s && s.connected) {
      return (
        <div className="MarketplaceAdmin-note" style={{ marginTop: 10 }}>
          <i className="fab fa-github" />
          <span style={{ flex: 1 }}>{this.ghT('github_connected_as', 'Conectado') + (s.login ? ' - ' + s.login : '')}</span>
          <button type="button" className="MpAdminBtn MpAdminBtn--text" onclick={() => this.disconnectGithub()}>
            {this.ghT('github_disconnect', 'Desconectar')}
          </button>
        </div>
      );
    }

    return (
      <div style={{ marginTop: 10 }}>
        <button
          type="button"
          className="MpAdminBtn"
          disabled={this.githubConnecting || (s ? !s.configured : false)}
          onclick={() => this.connectGithub()}
        >
          <i className="fab fa-github" />{' '}
          {this.githubConnecting ? this.ghT('github_connecting', 'Conectando…') : this.ghT('github_connect', 'Conectar com GitHub')}
        </button>
        {s && !s.configured && (
          <p className="MpForm-hint">{this.ghT('github_configure_first', 'Preencha o Client ID/Secret e salve antes de conectar.')}</p>
        )}
      </div>
    );
  }

  /** True quando o valor do input difere do que o navegador carregou no boot. */
  shopPathDirty(): boolean {
    const current = String(this.setting('marketplace.shop_path')() || '/shop');
    return current !== this.initialShopPath;
  }

  /** Proxy to the parent ExtensionPage's setting stream. */
  setting(key: string) {
    return this.attrs.page.setting(key);
  }

  /** Conjunto de chaves de menu desativadas (lê o CSV `marketplace.nav_disabled`). */
  navDisabledSet(): Set<string> {
    return new Set(
      String(this.setting('marketplace.nav_disabled')() || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
  }

  toggleNav(key: string, enabled: boolean) {
    // Avisa antes de desligar um item crítico (Loja, Carrinho, etc.) — sem ele
    // o usuário perde acesso a partes centrais do marketplace.
    if (!enabled && NAV_ITEMS.find((i) => i.key === key)?.important) {
      const warn = this.ghT(
        'nav_disable_warning',
        'Atenção: este é um item importante do marketplace. Desativá-lo remove o acesso por ele no fórum. Continuar?'
      );
      if (!window.confirm(warn)) {
        m.redraw();
        return;
      }
    }
    const s = this.navDisabledSet();
    if (enabled) s.delete(key);
    else s.add(key);
    this.setting('marketplace.nav_disabled')(Array.from(s).join(','));
  }

  resyncStripe() {
    if (this.resyncing) return;
    app.modal.show(ConfirmModal as any, {
      title: (app.translator.trans('ramon-marketplace.admin.settings.stripe_resync_confirm_title') as unknown as string) || 'Re-sincronizar Stripe?',
      message:
        (app.translator.trans('ramon-marketplace.admin.settings.stripe_resync_confirm') as unknown as string) ||
        'Os IDs salvos serão substituídos por novos criados na conta atual. Útil ao trocar de test/live.',
      confirmLabel: (app.translator.trans('ramon-marketplace.admin.settings.stripe_resync_action') as unknown as string) || 'Re-sincronizar',
      onConfirm: () => this.runResync(),
    });
  }

  async runResync() {
    this.resyncing = true;
    m.redraw();
    try {
      const r = await api('POST', '/marketplace/admin/stripe/resync');
      const d = r.data || {};
      const failedCount = Array.isArray(d.failed) ? d.failed.length : 0;
      app.alerts.show(
        { type: failedCount > 0 ? 'warning' : 'success' },
        (app.translator.trans('ramon-marketplace.admin.settings.stripe_resync_result', {
          synced: d.synced ?? 0,
          skipped: d.skipped ?? 0,
          failed: failedCount,
        }) as unknown as string) || `Sincronizados: ${d.synced}, ignorados: ${d.skipped}, falhas: ${failedCount}`
      );
    } catch (e: any) {
      const code = e?.response?.error || 'stripe_resync_error';
      app.alerts.show({ type: 'error' }, (app.translator.trans('ramon-marketplace.admin.settings.' + code) as unknown as string) || code);
    } finally {
      this.resyncing = false;
      m.redraw();
    }
  }

  /** Título de card do bloco "Configurações". */
  sectionTitle(key: string, fallback: string) {
    return (app.translator.trans('ramon-marketplace.admin.settings.' + key) as unknown as string) || fallback;
  }

  /**
   * Card padrão das configurações. Agrupa campos relacionados sob um título com
   * ícone e um texto de apoio, reusando os tokens --mp-* do design system.
   */
  card(opts: { icon: string; title: any; hint?: any; children: any }) {
    return (
      <section className="MpAdminCard">
        <header className="MpAdminCard-head">
          <span className="MpAdminCard-icon">
            <i className={opts.icon} />
          </span>
          <div className="MpAdminCard-heading">
            <h3 className="MpAdminCard-title">{opts.title}</h3>
            {opts.hint ? <p className="MpAdminCard-hint">{opts.hint}</p> : null}
          </div>
        </header>
        <div className="MpAdminCard-body MpForm">{opts.children}</div>
      </section>
    );
  }

  /** Sub-título dentro de um card, separando blocos relacionados. */
  subhead(title: any, hint?: any) {
    return (
      <div className="MpAdminCard-subhead">
        <strong>{title}</strong>
        {hint ? <p className="MpForm-hint">{hint}</p> : null}
      </div>
    );
  }

  /** Toggle on/off no padrão .MpToggle ligado a um setting booleano ('1'/'0'). */
  toggle(opts: { key: string; label: any; hint?: any; defaultOn?: boolean }) {
    const stream = this.setting(opts.key);
    const checked = opts.defaultOn ? stream() !== '0' : stream() === '1';
    return (
      <label className="MpToggle">
        <input type="checkbox" checked={checked} onchange={(e: Event) => stream((e.target as HTMLInputElement).checked ? '1' : '0')} />
        <span className="MpToggle-track" />
        <span className="MpToggle-label">
          {opts.label}
          {opts.hint ? <small>{opts.hint}</small> : null}
        </span>
      </label>
    );
  }

  /** Campo de texto/senha/número ligado direto ao stream do setting via bidi. */
  textField(key: string, label: any, type = 'text', hint?: any) {
    return (
      <div className="MpForm-field">
        <label>{label}</label>
        <input className="FormControl" type={type} bidi={this.setting(key)} />
        {hint ? <p className="MpForm-hint">{hint}</p> : null}
      </div>
    );
  }

  /** Campo numérico com clamp [min,max] e fallback, mantendo o stream string. */
  numberField(opts: { key: string; label: any; min: number; max: number; step?: number; def: number; hint?: any; integer?: boolean }) {
    const stream = this.setting(opts.key);
    return (
      <div className="MpForm-field">
        <label>{opts.label}</label>
        <input
          className="FormControl"
          type="number"
          min={String(opts.min)}
          max={String(opts.max)}
          step={String(opts.step ?? 1)}
          value={stream() || String(opts.def)}
          oninput={(e: Event) => {
            const raw = (e.target as HTMLInputElement).value;
            const parsed = opts.integer ? parseInt(raw || String(opts.def), 10) : parseFloat(raw || String(opts.def));
            const v = Math.max(opts.min, Math.min(opts.max, isNaN(parsed) ? opts.def : parsed));
            stream(String(v));
          }}
        />
        {opts.hint ? <p className="MpForm-hint">{opts.hint}</p> : null}
      </div>
    );
  }

  selectField(key: string, label: any, options: string[], hint?: any) {
    return (
      <div className="MpForm-field">
        <label>{label}</label>
        <select className="FormControl" value={this.setting(key)()} onchange={(e: Event) => this.setting(key)((e.target as HTMLSelectElement).value)}>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        {hint ? <p className="MpForm-hint">{hint}</p> : null}
      </div>
    );
  }

  t(k: string) {
    return app.translator.trans('ramon-marketplace.admin.settings.' + k);
  }

  /**
   * Seções das configurações: cada uma é uma entrada na sub-nav lateral e
   * renderiza seus cards no painel. Os cards são lazy (função) para só montar
   * a seção ativa — menos DOM e sem misturar tudo num scroll único. Os streams
   * de setting vivem na ExtensionPage (não no DOM), então trocar de seção não
   * perde edições não salvas.
   */
  sectionsDef(): Array<{ key: string; icon: string; cards: () => any[] }> {
    return [
      { key: 'group_store', icon: 'fas fa-store', cards: () => [this.cardStore(), this.cardPayments(), this.cardCommission()] },
      { key: 'group_features', icon: 'fas fa-sliders-h', cards: () => [this.cardFeatures(), this.cardGiftCards(), this.cardBump()] },
      { key: 'group_comms', icon: 'fas fa-bullhorn', cards: () => [this.cardEmails(), this.cardNav()] },
      { key: 'group_security', icon: 'fas fa-shield-alt', cards: () => [this.cardSecurity(), this.cardSigning()] },
      { key: 'group_integrations', icon: 'fas fa-plug', cards: () => [this.cardAdvanced()] },
      { key: 'group_system', icon: 'fas fa-power-off', cards: () => [this.cardExtensionState()] },
    ];
  }

  /**
   * Estado da extensão: reexpõe o liga/desliga NATIVO do Flarum (o mesmo da
   * página "Extensões"), que o takeover do admin esconde junto com o
   * `.ExtensionPage-header` (ver shell.less). Sem isto, não há como desativar o
   * marketplace pelo painel. Reusa page.toggle()/isEnabled()/changingState — a
   * `page` É a ExtensionPage. toggle() faz PATCH /extensions/{id} e recarrega.
   */
  cardExtensionState() {
    const page = this.attrs.page;
    const enabled = typeof page.isEnabled === 'function' ? page.isEnabled() : true;
    const changing = !!page.changingState;
    return this.card({
      icon: 'fas fa-power-off',
      title: this.t('ext_state_title') || 'Estado da extensão',
      hint:
        this.t('ext_state_hint') ||
        'Desativar desliga o marketplace inteiro no fórum (menu, loja, checkout, área /my/*) até você reativar. É o mesmo liga/desliga da página Extensões do Flarum; os dados são preservados.',
      children: (
        <div className="MpForm-field">
          <Switch state={changing ? !enabled : enabled} loading={changing} onchange={() => page.toggle()}>
            {enabled ? this.t('ext_state_on') || 'Marketplace ativado' : this.t('ext_state_off') || 'Marketplace desativado'}
          </Switch>
          <p className="MpForm-hint">
            {this.t('ext_state_note') ||
              'Ao desativar, a página recarrega e a extensão é desligada na hora. Para reativar, use a página Extensões do Flarum.'}
          </p>
        </div>
      ),
    });
  }

  /**
   * Card da chave de assinatura (componente próprio). Fica sem key de propósito:
   * é irmão de cards não-keyados no mesmo fragment, e Mithril exige tudo-ou-nada.
   */
  cardSigning() {
    return <SigningKeyCard />;
  }

  view() {
    const sections = this.sectionsDef();
    const active = sections.find((s) => s.key === this.activeSection) || sections[0];

    return (
      <div className="MarketplaceSettings MpSettings">
        <aside className="MpSettings-nav">
          {sections.map((s) => (
            <button
              key={s.key}
              type="button"
              className={'MpSettings-navItem' + (s.key === active.key ? ' active' : '')}
              onclick={() => {
                this.activeSection = s.key;
              }}
            >
              <i className={s.icon} />
              <span>{this.t(s.key)}</span>
            </button>
          ))}
        </aside>

        <div className="MpSettings-pane">
          <div className="MpSettings-paneHead">
            <h2>{this.t(active.key)}</h2>
          </div>
          <div className="MpSettings-grid">{active.cards()}</div>
          <div className="MarketplaceSettings-saveBar">{this.attrs.page.submitButton()}</div>
        </div>
      </div>
    );
  }

  /** Loja: identidade, URL, fuso e tipos de produto. */
  cardStore() {
    return this.card({
      icon: 'fas fa-store',
      title: this.t('store'),
      hint: this.sectionTitle('store_card_hint', 'Identidade, endereço e tipos de produto que sua loja vende.'),
      children: (
        <>
          {this.textField('marketplace.store_name', this.t('store_name'))}

          <div className="MpForm-field">
            <label>{this.t('shop_path')}</label>
            <input
              className="FormControl"
              type="text"
              placeholder="/shop"
              value={this.setting('marketplace.shop_path')() || '/shop'}
              oninput={(e: Event) => {
                let v = (e.target as HTMLInputElement).value.toLowerCase();
                v = v.replace(/[^a-z0-9\-/]/g, '');
                if (v && v[0] !== '/') v = '/' + v;
                this.setting('marketplace.shop_path')(v || '/shop');
              }}
            />
            <p className="MpForm-hint">{this.t('shop_path_hint')}</p>
            {this.shopPathDirty() && (
              <p className="MpForm-hint MpForm-hint--warn">
                <i className="fas fa-info-circle" />{' '}
                {(this.t('shop_path_reload_hint') as unknown as string) ||
                  'Após salvar, recarregue qualquer aba do fórum aberta para a nova URL passar a funcionar.'}
              </p>
            )}
          </div>

          <div className="MpForm-field">
            <label>{this.t('timezone') || 'Timezone'}</label>
            <select
              className="FormControl"
              value={this.setting('marketplace.timezone')() || 'America/Sao_Paulo'}
              onchange={(e: Event) => this.setting('marketplace.timezone')((e.target as HTMLSelectElement).value)}
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            <p className="MpForm-hint">
              {this.t('timezone_hint') || 'Fuso usado em horários exibidos no admin e nos comandos console. Não afeta o storage (sempre UTC).'}
            </p>
          </div>

          {this.subhead(
            this.t('shop_types_title') || 'Tipos de produto disponíveis',
            this.t('shop_types_hint') ||
              'Desligue os tipos que você não vende. Produtos do tipo desabilitado somem da loja, do checkout e da página de detalhe.'
          )}

          <div className="MpForm-toggles">
            {(['physical', 'digital', 'composer', 'pool', 'course', 'book', 'plans'] as const).map((kind) =>
              this.toggle({
                key: 'marketplace.' + kind + '_enabled',
                label: this.t(kind + '_enabled'),
                hint: this.t(kind + '_enabled_hint'),
              })
            )}
          </div>
        </>
      ),
    });
  }

  /** Pagamentos & Stripe: moeda, conversão, frete, chaves e taxas. */
  cardPayments() {
    return this.card({
      icon: 'fab fa-stripe-s',
      title: this.sectionTitle('payments_card_title', 'Pagamentos & Stripe'),
      hint: this.sectionTitle('payments_card_hint', 'Moeda, conversão de câmbio, frete e a integração de pagamento via Stripe.'),
      children: (
        <>
          {this.subhead(this.t('currency'))}
          <div className="MpForm-row3">
            {this.selectField('marketplace.currency', this.t('currency_code'), ['BRL', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'])}
            {this.textField('marketplace.currency_symbol', this.t('currency_symbol'))}
            {this.selectField('marketplace.currency_position', this.t('currency_position'), ['before', 'after'])}
          </div>
          <div className="MpForm-row2">
            {this.textField('marketplace.decimal_separator', this.t('decimal_separator'))}
            {this.textField('marketplace.thousand_separator', this.t('thousand_separator'))}
          </div>

          {this.subhead(
            this.t('fx_section') || 'Currency conversion',
            this.t('fx_section_hint') ||
              'Customers viewing the forum in English see prices in USD. The store still charges in the configured currency.'
          )}
          {this.textField('marketplace.fx_usd', this.t('fx_usd'), 'number', this.t('fx_usd_hint') || '1 BRL = X USD. Update periodically.')}

          {this.subhead(this.t('shipping'))}
          <div className="MpForm-row2">
            {this.textField('marketplace.free_shipping_over', this.t('free_shipping_over'), 'number')}
            {this.textField('marketplace.default_shipping_cost', this.t('default_shipping_cost'), 'number')}
          </div>

          {this.subhead(this.t('stripe'))}
          {this.toggle({ key: 'marketplace.stripe_enabled', label: this.t('stripe_enabled') })}
          {this.stripeModeSelect()}
          {this.textField('marketplace.stripe_publishable_key', this.t('stripe_publishable_key'))}
          {this.textField('marketplace.stripe_secret_key', this.t('stripe_secret_key'), 'password')}
          {this.textField('marketplace.stripe_webhook_secret', this.t('stripe_webhook_secret'), 'password')}
          <p className="MpForm-hint">
            {this.t('webhook_url')}: <code>{app.forum.attribute('apiUrl')}/marketplace/stripe/webhook</code>
          </p>

          <div className="MpForm-field">
            <button type="button" className="MpAdminBtn" disabled={this.resyncing} onclick={() => this.resyncStripe()}>
              <i className={this.resyncing ? 'fas fa-circle-notch fa-spin' : 'fas fa-sync-alt'} />{' '}
              {this.t('stripe_resync') || 'Re-sincronizar Stripe'}
            </button>
            <p className="MpForm-hint">
              {this.t('stripe_resync_hint') ||
                'Recria os Stripe Products + Prices de TODOS os produtos recorrentes na conta Stripe atual. Use após trocar de modo test → live (ou vice-versa) para que os IDs antigos não causem erro "No such price". Assinantes existentes mantêm o Price antigo até upgrade/downgrade.'}
            </p>
          </div>

          {this.subhead(this.t('stripe_fees') || 'Repasse de taxa Stripe')}
          {this.toggle({
            key: 'marketplace.stripe_fee_passthrough',
            label: this.t('stripe_fee_passthrough') || 'Repassar taxa de processamento ao cliente',
            hint:
              this.t('stripe_fee_passthrough_hint') ||
              'Adiciona uma linha "Taxa de processamento" no checkout, calculada via gross-up para que você receba o valor cheio. Cobre a taxa que o Stripe deduz da sua conta.',
          })}
          {this.textField(
            'marketplace.stripe_fee_percent',
            this.t('stripe_fee_percent'),
            'text',
            this.t('stripe_fee_percent_hint') ||
              'Percentual da taxa Stripe (ex.: 3.99 para 3.99% no BR; 2.9 para 2.9% global). Confira na sua dashboard.'
          )}
          {this.textField(
            'marketplace.stripe_fee_fixed',
            this.t('stripe_fee_fixed'),
            'text',
            this.t('stripe_fee_fixed_hint') || 'Valor fixo cobrado por transação (ex.: 0.40 BR; 0.30 USD).'
          )}
        </>
      ),
    });
  }

  /** Comissão & repasses: marketplace multivendedor + Stripe Connect. */
  cardCommission() {
    return this.card({
      icon: 'fas fa-hand-holding-usd',
      title: this.sectionTitle('commission_card_title', 'Comissão & repasses'),
      hint:
        this.t('sellers_hint') ||
        'Permite que membros com a permissão "Abrir loja" vendam pelo marketplace. As lojas nascem pendentes e você aprova na aba Vendedores.',
      children: (
        <>
          {this.toggle({
            key: 'marketplace.sellers_enabled',
            label: this.t('sellers_enabled') || 'Ativar marketplace multivendedor',
            hint: this.t('sellers_enabled_hint') || 'Quando ligado, membros autorizados veem a área "Minha Loja" no fórum.',
          })}

          <div className="MpForm-field">
            <label>{this.t('commission_percent') || 'Comissão da plataforma (%)'}</label>
            <input
              className="FormControl"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={this.setting('marketplace.commission_percent')() || '10'}
              oninput={(e: Event) => {
                const v = Math.max(0, Math.min(100, parseFloat((e.target as HTMLInputElement).value || '10') || 0));
                this.setting('marketplace.commission_percent')(String(v));
              }}
            />
            <p className="MpForm-hint">
              {this.t('commission_percent_hint') ||
                'Percentual que a plataforma retém sobre cada venda de vendedor. Pode ser sobrescrito por vendedor na aba Vendedores. O repasse do restante chega na fase do Stripe Connect.'}
            </p>
          </div>

          {this.subhead(this.t('connect_section') || 'Stripe Connect (vendedores)')}
          <div className="MpForm-field">
            <label>{this.t('connect_client_id') || 'Stripe Connect Client ID (ca_…)'}</label>
            <input className="FormControl" type="text" bidi={this.setting('marketplace.stripe_connect_client_id')} />
            <p className="MpForm-hint">
              {this.t('connect_client_id_hint') ||
                'No painel do Stripe → Connect → Settings, copie o OAuth client ID (ca_…) do seu app Standard e cole aqui. Use a Callback URL abaixo no campo Redirects do app.'}
            </p>
            <p className="MpForm-hint">
              {this.t('connect_callback_label') || 'Callback URL'}: <code>{app.forum.attribute('apiUrl')}/marketplace/connect/callback</code>
            </p>
          </div>
        </>
      ),
    });
  }

  /** Recursos: contas automáticas, avaliações, embed em posts. */
  cardFeatures() {
    return this.card({
      icon: 'fas fa-sliders-h',
      title: this.sectionTitle('features_card_title', 'Recursos'),
      hint: this.sectionTitle('features_card_hint', 'Contas de comprador, avaliações de produto e cards de embed em posts.'),
      children: (
        <>
          {this.subhead(this.t('accounts') || 'Contas de usuário')}
          {this.toggle({
            key: 'marketplace.auto_create_user',
            label: this.t('auto_create_user') || 'Criar conta automaticamente ao comprar',
            hint:
              this.t('auto_create_user_hint') ||
              'Se o comprador não tiver conta no fórum, cria uma automaticamente com o e-mail do checkout. O link para definir a senha é incluído no e-mail de boas-vindas.',
          })}

          {this.subhead(this.t('reviews'))}
          {this.toggle({ key: 'marketplace.allow_reviews', label: this.t('allow_reviews') })}
          {this.toggle({ key: 'marketplace.require_purchase_to_review', label: this.t('require_purchase') })}

          {this.subhead(
            this.t('embed') || 'Embed em posts',
            this.t('embed_hint') ||
              'Quando alguém cola um link de produto da loja num post, vira um card visual com imagem, preço e descrição (igual Discord faz com YouTube).'
          )}
          {this.toggle({ key: 'marketplace.embed_enabled', label: this.t('embed_enabled') || 'Ativar embed de produtos em posts' })}

          {this.subhead(
            this.t('refund_requests') || 'Solicitações de reembolso',
            this.t('refund_requests_hint') ||
              'Permite que o cliente abra solicitações de reembolso pelo painel /my/orders. Avalie cada caso manualmente - produto digital geralmente não é reembolsado.'
          )}
          {this.toggle({
            key: 'marketplace.refund_requests_enabled',
            label: this.t('refund_requests_enabled') || 'Ativar painel de solicitações de reembolso',
          })}
          {this.numberField({
            key: 'marketplace.refund_request_window_days',
            label: this.t('refund_request_window_days') || 'Janela para solicitar (dias após pagamento)',
            min: 1,
            max: 180,
            def: 14,
            integer: true,
            hint:
              this.t('refund_request_window_days_hint') ||
              'Após esse prazo a partir do paid_at, o botão "Solicitar reembolso" desaparece para o cliente.',
          })}
          {this.toggle({
            key: 'marketplace.payout_escrow_enabled',
            defaultOn: true,
            label: this.t('payout_escrow_enabled') || 'Reter repasse ao vendedor até fechar a janela de reembolso',
            hint:
              this.t('payout_escrow_enabled_hint') ||
              'Com escrow ligado, o Transfer ao vendedor só sai após paid_at + a janela acima. Reembolso na janela cancela o repasse retido, sem estorno de Transfer (evita saldo negativo na conta Connect).',
          })}

          {this.subhead(this.t('discovery') || 'Descoberta e curadoria')}
          {this.toggle({
            key: 'marketplace.collections_enabled',
            defaultOn: true,
            label: this.t('collections_enabled') || 'Ativar coleções curadas',
            hint:
              this.t('collections_enabled_hint') ||
              'Desligado, as coleções somem do menu, as páginas /collections e /collection ficam indisponíveis e a gestão no admin é bloqueada.',
          })}
        </>
      ),
    });
  }

  /** GitHub / Composer: sync de releases e conexão OAuth. */
  cardGithub() {
    return (
      <>
        {this.subhead(
          this.t('github_title') || 'GitHub (Composer)',
          this.t('github_hint') || 'Conecte produtos Composer a um repositório GitHub para puxar releases e o README automaticamente.'
        )}
        {this.toggle({
          key: 'marketplace.github_release_sync_enabled',
          label: this.t('github_sync_enabled') || 'Sincronização automática de releases',
          hint:
            this.t('github_sync_enabled_hint') ||
            'Importa novas releases dos produtos com repositório configurado. Roda de hora em hora como reforço; com o webhook abaixo, a importação é imediata ao publicar a release.',
          defaultOn: true,
        })}

        {this.subhead(
          this.t('github_webhook_title') || 'Webhook (tempo real)',
          this.t('github_webhook_hint') ||
            'Adicione um webhook no repositório para importar a release no instante em que ela é publicada, sem esperar o sync.'
        )}
        <p className="MpForm-hint">
          {this.t('github_webhook_url_label') || 'Payload URL'}: <code>{app.forum.attribute('apiUrl')}/marketplace/github/webhook</code>
        </p>
        <p className="MpForm-hint">
          {this.t('github_webhook_secret_label') || 'Secret'}: <code>{this.githubStatus?.webhook_secret || '…'}</code>{' '}
          <button type="button" className="MpAdminBtn MpAdminBtn--text" onclick={() => this.rotateWebhookSecret()}>
            <i className="fas fa-rotate" /> {this.t('github_webhook_rotate') || 'Rotacionar'}
          </button>
        </p>
        <p className="MpForm-hint">
          {this.t('github_webhook_setup_hint') ||
            'No GitHub: Settings → Webhooks → Add webhook. Content type: application/json, event "Releases". Cole a URL e o secret acima.'}
        </p>

        {this.subhead(this.t('github_oauth_title') || 'Conexão OAuth')}
        <p className="MpForm-hint">
          {this.t('github_oauth_hint') ||
            'Crie um GitHub OAuth App e cole o Client ID/Secret. Use a URL de callback abaixo no campo "Authorization callback URL" do app.'}
        </p>
        <p className="MpForm-hint">
          {this.t('github_callback_label') || 'Callback URL'}: <code>{app.forum.attribute('apiUrl')}/marketplace/github/callback</code>
        </p>
        {this.textField('marketplace.github_oauth_client_id', this.t('github_client_id'))}
        {this.textField('marketplace.github_oauth_client_secret', this.t('github_client_secret'), 'password')}
        {this.renderGithubConnection()}

        {this.subhead(this.t('github_advanced') || 'Avançado')}
        {this.textField(
          'marketplace.github_token',
          this.t('github_token'),
          'password',
          this.t('github_token_hint') ||
            'Alternativa ao OAuth: cole um token pessoal (read-only). A conexão OAuth preenche este campo automaticamente.'
        )}
      </>
    );
  }

  /** Gift cards: liga/desliga a venda + personaliza a página (título, descrição, denominações). */
  cardGiftCards() {
    return this.card({
      icon: 'fas fa-gift',
      title: this.t('gift_cards_title') || 'Gift cards',
      hint: this.t('gift_cards_hint') || 'Venda de vale-presente e a página que o comprador vê.',
      children: [
        this.toggle({ key: 'marketplace.giftcards_enabled', label: this.t('gift_enabled') || 'Ativar venda de gift cards', defaultOn: true }),
        this.toggle({
          key: 'marketplace.giftcard_allow_custom',
          label: this.t('gift_allow_custom') || 'Permitir valor personalizado',
          defaultOn: true,
        }),
        this.numberField({ key: 'marketplace.giftcard_min', label: this.t('gift_min') || 'Valor mínimo', min: 1, max: 100000, step: 1, def: 10 }),
        this.numberField({ key: 'marketplace.giftcard_max', label: this.t('gift_max') || 'Valor máximo', min: 1, max: 100000, step: 1, def: 1000 }),
        this.textField(
          'marketplace.giftcard_presets',
          this.t('gift_presets') || 'Denominações prontas',
          'text',
          this.t('gift_presets_hint') || 'Valores separados por vírgula (ex.: 25, 50, 100, 200). Aparecem como botões na página.'
        ),
        this.textField('marketplace.giftcard_page_title', this.t('gift_page_title') || 'Título da página (opcional)'),
        this.textField('marketplace.giftcard_page_desc', this.t('gift_page_desc') || 'Descrição da página (opcional)'),
      ],
    });
  }

  /** Bump (subir anúncio): intervalo entre subidas e tier premium por grupo. */
  cardBump() {
    return this.card({
      icon: 'fas fa-arrow-up',
      title: this.t('bump_title') || 'Subir anúncio (bump)',
      hint:
        this.t('bump_hint') ||
        'O vendedor sobe o produto ao topo da loja; se houver discussão vinculada, ela também sobe no fórum. Defina o intervalo mínimo entre subidas.',
      children: [
        this.toggle({ key: 'marketplace.bump_enabled', label: this.t('bump_enabled') || 'Ativar o recurso de subir anúncio', defaultOn: true }),
        this.numberField({
          key: 'marketplace.bump_cooldown_hours',
          label: this.t('bump_cooldown_hours') || 'Intervalo entre subidas (horas)',
          min: 0,
          max: 8760,
          step: 1,
          def: 24,
          integer: true,
        }),
        this.numberField({
          key: 'marketplace.bump_cooldown_hours_premium',
          label: this.t('bump_cooldown_premium') || 'Intervalo para assinantes premium (horas)',
          min: 0,
          max: 8760,
          step: 1,
          def: 6,
          integer: true,
          hint: this.t('bump_cooldown_premium_hint') || 'Assinantes do grupo premium abaixo sobem com mais frequência.',
        }),
        this.groupSelect(
          'marketplace.bump_premium_group_id',
          this.t('bump_premium_group') || 'Grupo premium',
          this.t('bump_premium_group_none') || '- Sem tier premium -',
          this.t('bump_premium_group_hint') ||
            'Membros deste grupo do Flarum usam o intervalo premium (normalmente concedido por um plano). Você também pode ativar o bump premium direto num plano.'
        ),
      ],
    });
  }

  /** E-mails automáticos: lembretes, expiração, boas-vindas. */
  cardEmails() {
    return this.card({
      icon: 'fas fa-envelope',
      title: this.t('emails') || 'E-mails automáticos',
      hint:
        this.t('emails_hint') ||
        'Usa o sistema de e-mail do Flarum (configurado em "E-mail" no admin do Flarum). Disparos diários são feitos via cron - configure php flarum schedule:run no servidor.',
      children: (
        <>
          {this.toggle({
            key: 'marketplace.email_renewal_enabled',
            label: this.t('email_renewal_enabled') || 'Lembrete de renovação',
            hint: this.t('email_renewal_hint') || 'Manda lembrete de renovação X dias antes da próxima cobrança.',
          })}
          {this.textField('marketplace.email_renewal_days_before', this.t('email_renewal_days_before'), 'number')}
          {this.toggle({
            key: 'marketplace.email_expired_enabled',
            label: this.t('email_expired_enabled') || 'Aviso de assinatura expirada',
            hint:
              this.t('email_expired_hint') || 'Avisa o cliente quando a assinatura é cancelada/expira (após falha de pagamento ou fim do período).',
          })}
          {this.toggle({
            key: 'marketplace.email_welcome_enabled',
            label: this.t('email_welcome_enabled') || 'E-mail de boas-vindas',
            hint: this.t('email_welcome_hint') || 'Manda e-mail de boas-vindas após o primeiro pedido pago.',
          })}
          {this.toggle({
            key: 'marketplace.abandoned_cart_enabled',
            label: this.t('abandoned_cart_enabled') || 'Lembrete de carrinho abandonado',
            hint: this.t('abandoned_cart_hint') || 'Avisa o comprador (in-app + e-mail) quando ele deixa itens no carrinho por um tempo.',
          })}
          {this.textField('marketplace.abandoned_cart_hours', this.t('abandoned_cart_hours') || 'Horas até considerar abandonado', 'number')}
        </>
      ),
    });
  }

  /** Menu do marketplace: liga/desliga cada item do submenu no fórum. */
  cardNav() {
    return this.card({
      icon: 'fas fa-bars',
      title: this.ghT('nav_title', 'Menu do marketplace'),
      hint: this.ghT(
        'nav_hint',
        'Ligue ou desligue cada item do menu do marketplace no fórum. Itens de recursos desligados (Cursos, Livros, Pacotes, Loja, Reembolsos) só aparecem se o recurso também estiver ligado.'
      ),
      children: (
        <div className="MpForm-toggles">
          {NAV_ITEMS.map((item) => {
            const enabled = !this.navDisabledSet().has(item.key);
            return (
              <label className="MpToggle" key={item.key}>
                <input type="checkbox" checked={enabled} onchange={(e: Event) => this.toggleNav(item.key, (e.target as HTMLInputElement).checked)} />
                <span className="MpToggle-track" />
                <span className="MpToggle-label">
                  <i className={item.icon} style={{ marginRight: 8, width: 16, textAlign: 'center' }} />
                  {this.ghT(item.label, item.key)}
                </span>
              </label>
            );
          })}
        </div>
      ),
    });
  }

  /** Segurança: proteção de licenças (multi-domínio, TTLs, telemetria). */
  cardSecurity() {
    return this.card({
      icon: 'fas fa-shield-alt',
      title: this.t('license_protection') || 'Proteção de licenças',
      hint: this.t('license_protection_hint') || 'Configurações da Camada 5 (multi-domínio + telemetria) e Camada 1 (payload server-side).',
      children: (
        <>
          {this.numberField({
            key: 'marketplace.license_max_domains',
            label: this.t('license_max_domains') || 'Domínios autorizados por licença',
            min: 1,
            max: 50,
            def: 3,
            integer: true,
            hint:
              this.t('license_max_domains_hint') ||
              'Quantos domínios diferentes a mesma chave pode autorizar (default 3 = cobre dev + staging + prod). Acima disso, /license/check rejeita e o admin é alertado.',
          })}
          {this.numberField({
            key: 'marketplace.license_suspicious_window_h',
            label: this.t('license_suspicious_window_h') || 'Janela de detecção de vazamento (horas)',
            min: 1,
            max: 720,
            def: 24,
            integer: true,
            hint:
              this.t('license_suspicious_window_h_hint') ||
              'Se mais domínios novos surgirem que o limite acima nessa janela, a licença é marcada como "suspeita" no painel.',
          })}
          {this.numberField({
            key: 'marketplace.license_payload_ttl',
            label: this.t('license_payload_ttl') || 'TTL do payload server-side (segundos)',
            min: 300,
            max: 86400,
            step: 60,
            def: 3600,
            integer: true,
            hint:
              this.t('license_payload_ttl_hint') ||
              'Por quanto tempo o payload assinado é válido. Mínimo 5 min, máximo 24 h. Menor = revoga mais rápido; maior = menos chamadas ao servidor.',
          })}
          {this.toggle({
            key: 'marketplace.allow_self_regenerate',
            label: this.t('allow_self_regenerate') || 'Permitir cliente regenerar a própria chave',
            hint:
              this.t('allow_self_regenerate_hint') ||
              'Quando desligado, o botão "Regenerar chave" some do /my/ - toda rotação de chave precisa passar pelo suporte. Revogações manuais ("Revogar" no painel) já bloqueiam regenerate independente desse toggle.',
          })}
          {this.numberField({
            key: 'marketplace.ticket_link_ttl',
            label: this.t('ticket_link_ttl') || 'TTL do link de ingresso (segundos)',
            min: 60,
            max: 3600,
            step: 30,
            def: 360,
            integer: true,
            hint:
              this.t('ticket_link_ttl_hint') ||
              'Validade do link assinado de download de asset pool (QR code). Regenerado a cada visita ao /my/ticket - link antigo expira para não vazar via screenshot. Mín. 60s, máx. 1h. Default 360s (6 min).',
          })}
        </>
      ),
    });
  }

  /** Avançado: GitHub / Composer (config técnica, menos usada no dia a dia). */
  cardAdvanced() {
    return this.card({
      icon: 'fab fa-github',
      title: this.sectionTitle('advanced_card_title', 'GitHub / Composer'),
      hint: this.sectionTitle('advanced_card_hint', 'Integração com GitHub para produtos Composer: sync de releases e conexão OAuth.'),
      children: this.cardGithub(),
    });
  }

  /**
   * Dropdown de Stripe mode (test/live) com detecção automática de troca.
   *
   * Comportamento ao alternar:
   *   1. Captura o secret atual ANTES de aplicar a troca — esse valor é a
   *      key do modo que estamos saindo (test, se vai pra live; vice-versa).
   *   2. Pergunta ao admin se quer (a) preservar essa key como BACKUP em
   *      `stripe_secret_key_alt` (refunds de pagamentos do modo antigo
   *      continuam funcionando via StripeCheckout::refundPaymentIntent
   *      que tem fallback pra alt key) e (b) sincronizar produtos pra
   *      conta nova depois.
   *   3. Se confirmado: salva alt-key, limpa o secret-key field (admin
   *      precisa colar a nova key), aplica a troca de modo, e oferece
   *      rodar o resync imediatamente.
   *   4. Se cancelado: reverte o dropdown (não troca o modo).
   *
   * O campo "Alternate secret key (previous mode)" foi REMOVIDO da UI —
   * ele agora é gerenciado automaticamente nessa transição. O valor
   * persistido segue lá no DB, só não fica exposto na tela.
   */
  stripeModeSelect() {
    const setting = this.setting('marketplace.stripe_mode');
    const currentMode = setting() || 'test';
    return (
      <div className="MpForm-field">
        <label>{this.t('stripe_mode')}</label>
        <select
          className="FormControl"
          value={currentMode}
          onchange={(e: Event) => {
            const target = e.target as HTMLSelectElement;
            const newMode = target.value;
            const oldMode = currentMode;
            if (newMode === oldMode) return;

            const secretStream = this.setting('marketplace.stripe_secret_key');
            const altStream = this.setting('marketplace.stripe_secret_key_alt');
            const currentSecret = (secretStream() || '').toString();

            // Só prompta backup se o secret atual parece a key do modo
            // que estamos saindo (sk_test_* vs sk_live_*). Caso contrário
            // (campo vazio, ou já contendo a key do modo novo — admin
            // colou antes de trocar o dropdown), pula direto.
            const looksLikeOldModeKey =
              (oldMode === 'test' && /^sk_test_/.test(currentSecret)) || (oldMode === 'live' && /^sk_live_/.test(currentSecret));

            const applyModeChange = () => {
              altStream(currentSecret);
              secretStream('');
              this.setting('marketplace.stripe_publishable_key')('');
              this.setting('marketplace.stripe_webhook_secret')('');
              setting(newMode);
              m.redraw();
            };

            if (looksLikeOldModeKey) {
              // Volta o select pro modo antigo até admin confirmar.
              target.value = oldMode;
              app.modal.show(ConfirmModal as any, {
                title:
                  (app.translator.trans('ramon-marketplace.admin.settings.stripe_mode_switch_title') as unknown as string) || 'Trocar modo Stripe?',
                message:
                  (app.translator.trans('ramon-marketplace.admin.settings.stripe_mode_switch_confirm', {
                    from: oldMode,
                    to: newMode,
                  }) as unknown as string) ||
                  `Você está trocando o modo Stripe de ${oldMode} para ${newMode}. A chave atual será preservada como backup (para reembolsos do modo ${oldMode}) e o campo "Secret key" será limpo para você colar a nova chave.`,
                confirmLabel:
                  (app.translator.trans('ramon-marketplace.admin.settings.stripe_mode_switch_action') as unknown as string) ||
                  'Trocar para ' + newMode,
                onConfirm: () => {
                  applyModeChange();
                  setTimeout(() => {
                    app.alerts.show(
                      { type: 'info', dismissible: true },
                      (app.translator.trans('ramon-marketplace.admin.settings.stripe_mode_switch_done', {
                        to: newMode,
                      }) as unknown as string) ||
                        `Modo trocado para ${newMode}. Cole a nova chave secreta, salve e depois clique em "Re-sincronizar Stripe" para recriar os produtos na conta nova.`
                    );
                  }, 50);
                },
              });
              return;
            }

            // Sem chave parecida com o modo antigo — troca direto.
            setting(newMode);
            m.redraw();
          }}
        >
          <option value="test">{this.t('stripe_mode_test')}</option>
          <option value="live">{this.t('stripe_mode_live')}</option>
        </select>
        <p className="MpForm-hint">
          {this.t('stripe_mode_hint') ||
            'Ao trocar de modo, a chave atual é preservada automaticamente como backup (para reembolsos de pagamentos antigos). Depois de trocar, cole a chave nova e clique em "Re-sincronizar Stripe".'}
        </p>
      </div>
    );
  }
}
