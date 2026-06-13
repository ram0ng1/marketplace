import app from 'flarum/admin/app';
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
  resyncing = false;
  initialShopPath = '';
  githubStatus: { configured: boolean; connected: boolean; login: string | null } | null = null;
  githubStatusLoaded = false;
  githubConnecting = false;

  oninit(vnode: { attrs: Attrs }) {
    this.attrs = vnode.attrs;
    this.initialShopPath = String(app.forum?.attribute('marketplace_shop_path') || '/shop');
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
          <span style={{ flex: 1 }}>{this.ghT('github_connected_as', 'Conectado') + (s.login ? ' — ' + s.login : '')}</span>
          <button type="button" className="Button Button--text" onclick={() => this.disconnectGithub()}>
            {this.ghT('github_disconnect', 'Desconectar')}
          </button>
        </div>
      );
    }

    return (
      <div style={{ marginTop: 10 }}>
        <button type="button" className="Button" disabled={this.githubConnecting || (s ? !s.configured : false)} onclick={() => this.connectGithub()}>
          <i className="fab fa-github" />{' '}
          {this.githubConnecting ? this.ghT('github_connecting', 'Conectando…') : this.ghT('github_connect', 'Conectar com GitHub')}
        </button>
        {s && !s.configured && (
          <p className="helpText">{this.ghT('github_configure_first', 'Preencha o Client ID/Secret e salve antes de conectar.')}</p>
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

  view() {
    return (
      <>
        <h2>{app.translator.trans('ramon-marketplace.admin.settings.title')}</h2>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.store')}</h3>
          {this.field('marketplace.store_name', 'store_name')}

          <div className="Form-group">
            <label>{app.translator.trans('ramon-marketplace.admin.settings.shop_path')}</label>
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
            <p className="helpText">{app.translator.trans('ramon-marketplace.admin.settings.shop_path_hint')}</p>
            {this.shopPathDirty() && (
              <p className="helpText" style={{ color: 'var(--mp-warning)', fontWeight: 600, marginTop: 6 }}>
                <i className="fas fa-info-circle" />{' '}
                {(app.translator.trans('ramon-marketplace.admin.settings.shop_path_reload_hint') as unknown as string) ||
                  'Após salvar, recarregue qualquer aba do fórum aberta para a nova URL passar a funcionar.'}
              </p>
            )}
          </div>

          <div className="Form-group">
            <label>{app.translator.trans('ramon-marketplace.admin.settings.timezone') || 'Timezone'}</label>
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
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.timezone_hint') ||
                'Fuso usado em horários exibidos no admin e nos comandos console. Não afeta o storage (sempre UTC).'}
            </p>
          </div>

          <h4
            style={{
              margin: '20px 0 8px',
              fontSize: 13,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--mp-muted)',
            }}
          >
            {app.translator.trans('ramon-marketplace.admin.settings.shop_types_title') || 'Tipos de produto disponíveis'}
          </h4>
          <p className="helpText" style={{ marginTop: 0, marginBottom: 12 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.shop_types_hint') ||
              'Desligue os tipos que você não vende. Produtos do tipo desabilitado somem da loja, do checkout e da página de detalhe.'}
          </p>

          {(['physical', 'digital', 'composer', 'pool', 'course', 'book'] as const).map((kind) => (
            <div key={kind} className="Form-group" style={{ marginBottom: 8 }}>
              <label className="MarketplaceToggle">
                <input
                  type="checkbox"
                  checked={this.setting('marketplace.' + kind + '_enabled')() === '1'}
                  onchange={(e: Event) => this.setting('marketplace.' + kind + '_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
                />
                <span className="MarketplaceToggle-track" />
                <span className="MarketplaceToggle-label">
                  {app.translator.trans('ramon-marketplace.admin.settings.' + kind + '_enabled')}
                  <small>{app.translator.trans('ramon-marketplace.admin.settings.' + kind + '_enabled_hint')}</small>
                </span>
              </label>
            </div>
          ))}
        </section>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.github_title') || 'GitHub (Composer)'}</h3>
          <p className="helpText" style={{ marginTop: 0, marginBottom: 12 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.github_hint') ||
              'Conecte produtos Composer a um repositório GitHub para puxar releases e o README automaticamente.'}
          </p>

          <div className="Form-group" style={{ marginBottom: 8 }}>
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={this.setting('marketplace.github_release_sync_enabled')() !== '0'}
                onchange={(e: Event) => this.setting('marketplace.github_release_sync_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />
              <span className="MarketplaceToggle-track" />
              <span className="MarketplaceToggle-label">
                {app.translator.trans('ramon-marketplace.admin.settings.github_sync_enabled') || 'Sincronização diária de releases'}
                <small>
                  {app.translator.trans('ramon-marketplace.admin.settings.github_sync_enabled_hint') ||
                    'Roda todo dia e importa novas releases dos produtos com repositório configurado.'}
                </small>
              </span>
            </label>
          </div>

          <h4 style={{ marginTop: 18, fontSize: 14, fontWeight: 700 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.github_oauth_title') || 'Conexão OAuth'}
          </h4>
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.github_oauth_hint') ||
              'Crie um GitHub OAuth App e cole o Client ID/Secret. Use a URL de callback abaixo no campo "Authorization callback URL" do app.'}
          </p>
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.github_callback_label') || 'Callback URL'}:{' '}
            <code>{app.forum.attribute('apiUrl')}/marketplace/github/callback</code>
          </p>

          {this.field('marketplace.github_oauth_client_id', 'github_client_id')}
          {this.field('marketplace.github_oauth_client_secret', 'github_client_secret', 'password')}

          {this.renderGithubConnection()}

          <h4 style={{ marginTop: 18, fontSize: 14, fontWeight: 700 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.github_advanced') || 'Avançado'}
          </h4>
          {this.field('marketplace.github_token', 'github_token', 'password')}
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.github_token_hint') ||
              'Alternativa ao OAuth: cole um token pessoal (read-only). A conexão OAuth preenche este campo automaticamente.'}
          </p>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.currency')}</h3>
          <div className="MarketplaceAdmin-row3">
            {this.select('marketplace.currency', 'currency_code', ['BRL', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'])}
            {this.field('marketplace.currency_symbol', 'currency_symbol')}
            {this.select('marketplace.currency_position', 'currency_position', ['before', 'after'])}
          </div>
          <div className="MarketplaceAdmin-row2">
            {this.field('marketplace.decimal_separator', 'decimal_separator')}
            {this.field('marketplace.thousand_separator', 'thousand_separator')}
          </div>

          <h4 style={{ marginTop: 24, fontSize: 14, fontWeight: 700 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.fx_section') || 'Currency conversion'}
          </h4>
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.fx_section_hint') ||
              'Customers viewing the forum in English see prices in USD. The store still charges in the configured currency.'}
          </p>
          <div className="Form-group">
            {this.field('marketplace.fx_usd', 'fx_usd', 'number')}
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.fx_usd_hint') || '1 BRL = X USD. Update periodically.'}
            </p>
          </div>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.shipping')}</h3>
          <div className="MarketplaceAdmin-row2">
            {this.field('marketplace.free_shipping_over', 'free_shipping_over', 'number')}
            {this.field('marketplace.default_shipping_cost', 'default_shipping_cost', 'number')}
          </div>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.stripe')}</h3>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.stripe_enabled')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.stripe_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.stripe_enabled')}
            </label>
          </div>
          {this.stripeModeSelect()}
          {this.field('marketplace.stripe_publishable_key', 'stripe_publishable_key')}
          {this.field('marketplace.stripe_secret_key', 'stripe_secret_key', 'password')}
          {this.field('marketplace.stripe_webhook_secret', 'stripe_webhook_secret', 'password')}
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.webhook_url')}:{' '}
            <code>{app.forum.attribute('apiUrl')}/marketplace/stripe/webhook</code>
          </p>

          <div className="Form-group" style={{ marginTop: 16 }}>
            <button type="button" className="Button" disabled={this.resyncing} onclick={() => this.resyncStripe()}>
              <i className={this.resyncing ? 'fas fa-circle-notch fa-spin' : 'fas fa-sync-alt'} />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.stripe_resync') || 'Re-sincronizar Stripe'}
            </button>
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.stripe_resync_hint') ||
                'Recria os Stripe Products + Prices de TODOS os produtos recorrentes na conta Stripe atual. Use após trocar de modo test → live (ou vice-versa) para que os IDs antigos não causem erro "No such price". Assinantes existentes mantêm o Price antigo até upgrade/downgrade.'}
            </p>
          </div>

          <h4 style="margin-top: 20px;">{app.translator.trans('ramon-marketplace.admin.settings.stripe_fees') || 'Repasse de taxa Stripe'}</h4>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.stripe_fee_passthrough')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.stripe_fee_passthrough')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.stripe_fee_passthrough') || 'Repassar taxa de processamento ao cliente'}
            </label>
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.stripe_fee_passthrough_hint') ||
                'Adiciona uma linha "Taxa de processamento" no checkout, calculada via gross-up para que você receba o valor cheio. Cobre a taxa que o Stripe deduz da sua conta.'}
            </p>
          </div>
          {this.field('marketplace.stripe_fee_percent', 'stripe_fee_percent')}
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.stripe_fee_percent_hint') ||
              'Percentual da taxa Stripe (ex.: 3.99 para 3.99% no BR; 2.9 para 2.9% global). Confira na sua dashboard.'}
          </p>
          {this.field('marketplace.stripe_fee_fixed', 'stripe_fee_fixed')}
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.stripe_fee_fixed_hint') ||
              'Valor fixo cobrado por transação (ex.: 0.40 BR; 0.30 USD).'}
          </p>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.emails') || 'E-mails automáticos'}</h3>
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.emails_hint') ||
              'Usa o sistema de e-mail do Flarum (configurado em "E-mail" no admin do Flarum). Disparos diários são feitos via cron — configure php flarum schedule:run no servidor.'}
          </p>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.email_renewal_enabled')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.email_renewal_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.email_renewal_enabled') || 'Lembrete de renovação'}
            </label>
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.email_renewal_hint') ||
                'Manda lembrete de renovação X dias antes da próxima cobrança.'}
            </p>
          </div>
          {this.field('marketplace.email_renewal_days_before', 'email_renewal_days_before')}
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.email_expired_enabled')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.email_expired_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.email_expired_enabled') || 'Aviso de assinatura expirada'}
            </label>
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.email_expired_hint') ||
                'Avisa o cliente quando a assinatura é cancelada/expira (após falha de pagamento ou fim do período).'}
            </p>
          </div>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.email_welcome_enabled')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.email_welcome_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.email_welcome_enabled') || 'E-mail de boas-vindas'}
            </label>
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.email_welcome_hint') ||
                'Manda e-mail de boas-vindas após o primeiro pedido pago.'}
            </p>
          </div>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.accounts') || 'Contas de usuário'}</h3>
          <div className="Form-group">
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={this.setting('marketplace.auto_create_user')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.auto_create_user')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />
              <span className="MarketplaceToggle-track" />
              <span className="MarketplaceToggle-label">
                {app.translator.trans('ramon-marketplace.admin.settings.auto_create_user') || 'Criar conta automaticamente ao comprar'}
                <small>
                  {app.translator.trans('ramon-marketplace.admin.settings.auto_create_user_hint') ||
                    'Se o comprador não tiver conta no fórum, cria uma automaticamente com o e-mail do checkout. O link para definir a senha é incluído no e-mail de boas-vindas.'}
                </small>
              </span>
            </label>
          </div>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>
            <i className="fas fa-store" style={{ marginRight: 8, color: 'var(--primary-color)' }} />
            {app.translator.trans('ramon-marketplace.admin.settings.sellers_title') || 'Marketplace multivendedor'}
          </h3>
          <p className="helpText" style={{ marginTop: 0 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.sellers_hint') ||
              'Permite que membros com a permissão "Abrir loja" vendam pelo marketplace. As lojas nascem pendentes e você aprova na aba Vendedores. O conector Stripe Connect e os repasses chegam na próxima fase.'}
          </p>

          <div className="Form-group" style={{ marginBottom: 8 }}>
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={this.setting('marketplace.sellers_enabled')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.sellers_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />
              <span className="MarketplaceToggle-track" />
              <span className="MarketplaceToggle-label">
                {app.translator.trans('ramon-marketplace.admin.settings.sellers_enabled') || 'Ativar marketplace multivendedor'}
                <small>
                  {app.translator.trans('ramon-marketplace.admin.settings.sellers_enabled_hint') ||
                    'Quando ligado, membros autorizados veem a área "Minha Loja" no fórum.'}
                </small>
              </span>
            </label>
          </div>

          <div className="Form-group">
            <label>{app.translator.trans('ramon-marketplace.admin.settings.commission_percent') || 'Comissão da plataforma (%)'}</label>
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
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.commission_percent_hint') ||
                'Percentual que a plataforma retém sobre cada venda de vendedor. Pode ser sobrescrito por vendedor na aba Vendedores. O repasse do restante chega na fase do Stripe Connect.'}
            </p>
          </div>

          <div className="Form-group">
            <label>{app.translator.trans('ramon-marketplace.admin.settings.connect_client_id') || 'Stripe Connect Client ID (ca_…)'}</label>
            <input className="FormControl" type="text" bidi={this.setting('marketplace.stripe_connect_client_id')} />
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.connect_client_id_hint') ||
                'No painel do Stripe → Connect → Settings, copie o OAuth client ID (ca_…) do seu app Standard e cole aqui. Use a Callback URL abaixo no campo Redirects do app.'}
            </p>
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.connect_callback_label') || 'Callback URL'}:{' '}
              <code>{app.forum.attribute('apiUrl')}/marketplace/connect/callback</code>
            </p>
          </div>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>
            <i className="fas fa-bars" style={{ marginRight: 8, color: 'var(--primary-color)' }} />
            {this.ghT('nav_title', 'Menu do marketplace')}
          </h3>
          <p className="helpText" style={{ marginTop: 0 }}>
            {this.ghT(
              'nav_hint',
              'Ligue ou desligue cada item do menu do marketplace no fórum. Itens de recursos desligados (Cursos, Livros, Pacotes, Loja, Reembolsos) só aparecem se o recurso também estiver ligado.'
            )}
          </p>
          {NAV_ITEMS.map((item) => {
            const enabled = !this.navDisabledSet().has(item.key);
            return (
              <div className="Form-group" key={item.key} style={{ marginBottom: 6 }}>
                <label className="MarketplaceToggle">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onchange={(e: Event) => this.toggleNav(item.key, (e.target as HTMLInputElement).checked)}
                  />
                  <span className="MarketplaceToggle-track" />
                  <span className="MarketplaceToggle-label">
                    <i className={item.icon} style={{ marginRight: 8, width: 16, textAlign: 'center' }} />
                    {this.ghT(item.label, item.key)}
                  </span>
                </label>
              </div>
            );
          })}
        </section>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.reviews')}</h3>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.allow_reviews')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.allow_reviews')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.allow_reviews')}
            </label>
          </div>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.require_purchase_to_review')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.require_purchase_to_review')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.require_purchase')}
            </label>
          </div>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>
            <i className="fas fa-link" style={{ marginRight: 8, color: 'var(--primary-color)' }} />
            {app.translator.trans('ramon-marketplace.admin.settings.embed') || 'Embed em posts'}
          </h3>
          <p className="helpText" style={{ marginTop: 0 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.embed_hint') ||
              'Quando alguém cola um link de produto da loja num post, vira um card visual com imagem, preço e descrição (igual Discord faz com YouTube).'}
          </p>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.embed_enabled')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.embed_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.embed_enabled') || 'Ativar embed de produtos em posts'}
            </label>
          </div>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>
            <i className="fas fa-shield-alt" style={{ marginRight: 8, color: 'var(--primary-color)' }} />
            {app.translator.trans('ramon-marketplace.admin.settings.license_protection') || 'Proteção de licenças'}
          </h3>
          <p className="helpText" style={{ marginTop: 0 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.license_protection_hint') ||
              'Configurações da Camada 5 (multi-domínio + telemetria) e Camada 1 (payload server-side).'}
          </p>

          <div className="Form-group">
            <label>{app.translator.trans('ramon-marketplace.admin.settings.license_max_domains') || 'Domínios autorizados por licença'}</label>
            <input
              className="FormControl"
              type="number"
              min="1"
              max="50"
              step="1"
              value={this.setting('marketplace.license_max_domains')() || '3'}
              oninput={(e: Event) => {
                const v = Math.max(1, Math.min(50, parseInt((e.target as HTMLInputElement).value || '3', 10) || 3));
                this.setting('marketplace.license_max_domains')(String(v));
              }}
            />
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.license_max_domains_hint') ||
                'Quantos domínios diferentes a mesma chave pode autorizar (default 3 = cobre dev + staging + prod). Acima disso, /license/check rejeita e o admin é alertado.'}
            </p>
          </div>

          <div className="Form-group">
            <label>
              {app.translator.trans('ramon-marketplace.admin.settings.license_suspicious_window_h') || 'Janela de detecção de vazamento (horas)'}
            </label>
            <input
              className="FormControl"
              type="number"
              min="1"
              max="720"
              step="1"
              value={this.setting('marketplace.license_suspicious_window_h')() || '24'}
              oninput={(e: Event) => {
                const v = Math.max(1, Math.min(720, parseInt((e.target as HTMLInputElement).value || '24', 10) || 24));
                this.setting('marketplace.license_suspicious_window_h')(String(v));
              }}
            />
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.license_suspicious_window_h_hint') ||
                'Se mais domínios novos surgirem que o limite acima nessa janela, a licença é marcada como "suspeita" no painel.'}
            </p>
          </div>

          <div className="Form-group">
            <label>{app.translator.trans('ramon-marketplace.admin.settings.license_payload_ttl') || 'TTL do payload server-side (segundos)'}</label>
            <input
              className="FormControl"
              type="number"
              min="300"
              max="86400"
              step="60"
              value={this.setting('marketplace.license_payload_ttl')() || '3600'}
              oninput={(e: Event) => {
                const v = Math.max(300, Math.min(86400, parseInt((e.target as HTMLInputElement).value || '3600', 10) || 3600));
                this.setting('marketplace.license_payload_ttl')(String(v));
              }}
            />
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.license_payload_ttl_hint') ||
                'Por quanto tempo o payload assinado é válido. Mínimo 5 min, máximo 24 h. Menor = revoga mais rápido; maior = menos chamadas ao servidor.'}
            </p>
          </div>

          <div className="Form-group">
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={this.setting('marketplace.allow_self_regenerate')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.allow_self_regenerate')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.allow_self_regenerate') || 'Permitir cliente regenerar a própria chave'}
            </label>
            <p className="helpText" style={{ marginTop: 6 }}>
              {app.translator.trans('ramon-marketplace.admin.settings.allow_self_regenerate_hint') ||
                'Quando desligado, o botão "Regenerar chave" some do /my/ — toda rotação de chave precisa passar pelo suporte. Revogações manuais ("Revogar" no painel) já bloqueiam regenerate independente desse toggle.'}
            </p>
          </div>

          <div className="Form-group">
            <label>{app.translator.trans('ramon-marketplace.admin.settings.ticket_link_ttl') || 'TTL do link de ingresso (segundos)'}</label>
            <input
              className="FormControl"
              type="number"
              min="60"
              max="3600"
              step="30"
              value={this.setting('marketplace.ticket_link_ttl')() || '360'}
              oninput={(e: Event) => {
                const v = Math.max(60, Math.min(3600, parseInt((e.target as HTMLInputElement).value || '360', 10) || 360));
                this.setting('marketplace.ticket_link_ttl')(String(v));
              }}
            />
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.ticket_link_ttl_hint') ||
                'Validade do link assinado de download de asset pool (QR code). Regenerado a cada visita ao /my/ticket — link antigo expira para não vazar via screenshot. Mín. 60s, máx. 1h. Default 360s (6 min).'}
            </p>
          </div>
        </section>

        <SigningKeyCard />

        <section className="MarketplaceSettings-section">
          <h3>
            <i className="fas fa-undo-alt" style={{ marginRight: 8, color: 'var(--primary-color)' }} />
            {app.translator.trans('ramon-marketplace.admin.settings.refund_requests') || 'Solicitações de reembolso'}
          </h3>
          <p className="helpText" style={{ marginTop: 0 }}>
            {app.translator.trans('ramon-marketplace.admin.settings.refund_requests_hint') ||
              'Permite que o cliente abra solicitações de reembolso pelo painel /my/orders. Avalie cada caso manualmente — produto digital geralmente não é reembolsado.'}
          </p>

          <div className="Form-group">
            <label className="MarketplaceToggle">
              <input
                type="checkbox"
                checked={this.setting('marketplace.refund_requests_enabled')() === '1'}
                onchange={(e: Event) => this.setting('marketplace.refund_requests_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')}
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.refund_requests_enabled') || 'Ativar painel de solicitações de reembolso'}
            </label>
          </div>

          <div className="Form-group">
            <label>
              {app.translator.trans('ramon-marketplace.admin.settings.refund_request_window_days') || 'Janela para solicitar (dias após pagamento)'}
            </label>
            <input
              className="FormControl"
              type="number"
              min="1"
              max="180"
              step="1"
              value={this.setting('marketplace.refund_request_window_days')() || '14'}
              oninput={(e: Event) => {
                const v = Math.max(1, Math.min(180, parseInt((e.target as HTMLInputElement).value || '14', 10) || 14));
                this.setting('marketplace.refund_request_window_days')(String(v));
              }}
            />
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.refund_request_window_days_hint') ||
                'Após esse prazo a partir do paid_at, o botão "Solicitar reembolso" desaparece para o cliente.'}
            </p>
          </div>
        </section>

        <div className="Form-group">{this.attrs.page.submitButton()}</div>
      </>
    );
  }

  field(key: string, label: string, type = 'text') {
    return (
      <div className="Form-group">
        <label>{app.translator.trans('ramon-marketplace.admin.settings.' + label)}</label>
        <input className="FormControl" type={type} bidi={this.setting(key)} />
      </div>
    );
  }

  select(key: string, label: string, options: string[]) {
    return (
      <div className="Form-group">
        <label>{app.translator.trans('ramon-marketplace.admin.settings.' + label)}</label>
        <select className="FormControl" value={this.setting(key)()} onchange={(e: Event) => this.setting(key)((e.target as HTMLSelectElement).value)}>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </div>
    );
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
      <div className="Form-group">
        <label>{app.translator.trans('ramon-marketplace.admin.settings.stripe_mode')}</label>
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
          <option value="test">{app.translator.trans('ramon-marketplace.admin.settings.stripe_mode_test')}</option>
          <option value="live">{app.translator.trans('ramon-marketplace.admin.settings.stripe_mode_live')}</option>
        </select>
        <p className="helpText">
          {app.translator.trans('ramon-marketplace.admin.settings.stripe_mode_hint') ||
            'Ao trocar de modo, a chave atual é preservada automaticamente como backup (para reembolsos de pagamentos antigos). Depois de trocar, cole a chave nova e clique em "Re-sincronizar Stripe".'}
        </p>
      </div>
    );
  }
}
