import app from 'flarum/forum/app';
import { confirmAsync } from '../../common/components/confirmAsync';
import Page from 'flarum/common/components/Page';
import extractText from 'flarum/common/utils/extractText';
import { MpNavHelper } from './MpNavHelper';
import Button from 'flarum/common/components/Button';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { composerRequire, copyCommand, copyCommandLines, copySnippet, copyValue } from '../../common/utils/clipboard';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';
import { mpImage } from '../../common/utils/mpImage';

declare const m: any;

type Package = {
  id: number;
  package_name: string;
  product_name: string;
  product_type?: 'physical' | 'digital' | 'service';
  product_image?: string | null;
  billing_cycle?: 'one_time' | 'monthly' | 'yearly';
  version: string | null;
  version_updated_at: string | null;
  order_reference: string;
  purchased_at: string;
  license_key: string | null;
  license_kind: 'subscription' | 'one_time' | null;
  license_scope: 'subscription' | 'one_time';
  license_id: number;
  license_revoked_at: string | null;
  can_regenerate: boolean;
};

type TokenRow = {
  id: number;
  name: string;
  preview: string;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

export default class PackagesPage extends Page {
  packages: Package[] = [];
  tokens: TokenRow[] = [];
  loading = true;
  creating = false;
  newName = '';
  lastToken: string | null = null;
  search = '';
  showSetup = false;

  private _loadStarted = false;
  private _disabled = false;
  private _pendingScrollToSetup = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpComposer-body';

    // Defesa em profundidade: se admin desligou o tipo Composer, manda
    // pro hub. PHP route já não existe nesse caso (404 nativo em URL
    // direta); JS guard cobre o caso de cache antigo do cliente.
    if (!app.forum?.attribute('marketplace_composer_enabled')) {
      this._disabled = true;
      setTimeout(() => m.route.set(app.route('marketplace.account')), 0);
      return;
    }

    app.setTitle(extractText(app.translator.trans('ramon-marketplace.forum.packages.title')));
    if (!loginGuard()) return;
    // Marca ANTES de carregar: sem isso o gate de `view()` dispara um 2º
    // load idêntico no 1º render (dois requests para a mesma tela). O gate
    // continua servindo ao caso que ele existe para: usuário que loga no
    // modal e precisa carregar a página depois.
    this._loadStarted = true;
    this.load();

    // Link direto pra seção de setup — aceita tanto /my/packages?setup=1
    // quanto /my/packages#composer-setup — pra poder mandar um link pronto
    // (site de marketing, e-mail) que já abre as instruções do Composer sem
    // o cliente precisar achar o botão sozinho.
    if (m.route.param('setup') || window.location.hash === '#composer-setup') {
      this.showSetup = true;
      this._pendingScrollToSetup = true;
    }
  }

  oncreate(vnode: any) {
    super.oncreate(vnode);
    if (this._pendingScrollToSetup) {
      this._pendingScrollToSetup = false;
      requestAnimationFrame(() => {
        document.getElementById('composer-setup')?.scrollIntoView({ block: 'start' });
      });
    }
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const [p, t] = await Promise.all([apiPreload('packages', '/marketplace/my/packages'), apiPreload('tokens', '/marketplace/my/tokens')]);
      this.packages = p.data ?? [];
      this.tokens = t.data ?? [];
    } catch {
      this.packages = [];
      this.tokens = [];
    }
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.packages.' + k, vars);
  }

  get repositoryUrl(): string {
    const forumUrl = (app.forum.attribute('baseUrl') as string) || window.location.origin;
    return forumUrl.replace(/\/$/, '') + '/api/marketplace/composer';
  }

  get authHost(): string {
    const forumUrl = (app.forum.attribute('baseUrl') as string) || window.location.origin;
    return new URL(forumUrl).host;
  }

  filteredPackages(): Package[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.packages;
    return this.packages.filter((p) => p.package_name.toLowerCase().includes(q) || p.product_name.toLowerCase().includes(q));
  }

  async createToken() {
    if (this.creating) return;
    this.creating = true;
    m.redraw();
    try {
      const r = await api('POST', '/marketplace/my/tokens', { name: this.newName || 'Composer' });
      this.lastToken = r.data.token;
      this.newName = '';
      await this.load();
    } catch {
      app.alerts.show({ type: 'error' }, this.t('create_error'));
    } finally {
      this.creating = false;
      m.redraw();
    }
  }

  async revokeToken(id: number) {
    const ok = await confirmAsync({
      title: (this.t('revoke_title') as unknown as string) || 'Revogar token',
      message: this.t('revoke_confirm') as unknown as string,
      confirmLabel: (this.t('revoke_action') as unknown as string) || 'Revogar',
      danger: true,
    });
    if (!ok) return;
    try {
      await api('DELETE', `/marketplace/my/tokens/${id}`);
      await this.load();
      app.alerts.show({ type: 'success' }, this.t('revoked'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('revoke_error'));
    }
  }

  async regenerateLicense(pkg: Package) {
    const ok = await confirmAsync({
      title: (this.t('regenerate_title') as unknown as string) || 'Gerar nova licença',
      message: this.t('regenerate_confirm') as unknown as string,
      confirmLabel: (this.t('regenerate_action') as unknown as string) || 'Gerar nova',
    });
    if (!ok) return;
    try {
      const r = await api('POST', `/marketplace/licenses/${pkg.license_scope}/${pkg.license_id}/regenerate`);
      pkg.license_key = r.data.license_key;
      pkg.license_revoked_at = null;
      pkg.can_regenerate = false;
      app.alerts.show({ type: 'success' }, this.t('regenerated'));
    } catch (e: any) {
      const code = e?.response?.error ?? 'regenerate_error';
      app.alerts.show({ type: 'error' }, this.t(code));
    } finally {
      m.redraw();
    }
  }

  /**
   * ClickFix: tudo que sai daqui para a área de transferência passa pelos
   * validadores de `utils/clipboard`. Comando é comando (sem quebra de linha,
   * sem metacaractere de shell), valor é uma linha só, e snippet de arquivo
   * mantém as quebras mas perde caracteres de controle. Recusa avisa o
   * usuário em vez de copiar algo diferente do que a tela mostra.
   */
  private announce(ok: boolean) {
    app.alerts.show(
      { type: ok ? 'success' : 'error' },
      ok ? this.t('copied') : this.t('copy_refused') || 'Nada foi copiado: o conteúdo não parece seguro.'
    );
  }

  async copyCommandText(text: string | null) {
    this.announce(await copyCommand(text));
  }

  async copyLines(text: string) {
    this.announce(await copyCommandLines(text));
  }

  async copyOpaque(text: string) {
    this.announce(await copyValue(text));
  }

  async copyFile(text: string) {
    this.announce(await copySnippet(text));
  }

  colorFor(name: string): string {
    const palette = ['#3f88f6', '#8b5cf6', '#e7672e', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  view() {
    if (this._disabled) return null;
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));
    if (!this._loadStarted) {
      this._loadStarted = true;
      this.load();
    }
    const list = this.filteredPackages();
    const activeToken = this.tokens.find((t) => !t.revoked_at);
    return (
      <div className="MpComposer">
        {MpNavHelper()}
        {/* Header unificado: título + contador + botão de configuração */}
        <header className="MpComposer-header">
          <div className="MpComposer-headerTitle">
            <h1>{this.t('title')}</h1>
            <span className="MpComposer-count">
              {this.packages.length} {this.t('packages_count') || 'pacotes'}
            </span>
          </div>
          <button
            type="button"
            className="MpBtn MpBtn--primary"
            onclick={() => {
              this.showSetup = !this.showSetup;
              m.redraw();
            }}
          >
            <i className={`fas ${this.showSetup ? 'fa-times' : 'fa-cog'}`} />{' '}
            {this.showSetup ? this.t('hide_setup') || 'Fechar' : this.t('show_setup') || 'Configurar Composer'}
          </button>
        </header>

        {this.showSetup && this.renderSetup(activeToken)}

        <section className="MpComposer-section">
          <div className="MpComposer-searchWrap">
            <i className="fas fa-search" />
            <input
              type="text"
              placeholder={this.t('search_placeholder') as unknown as string}
              value={this.search}
              oninput={(e: InputEvent) => {
                this.search = (e.target as HTMLInputElement).value;
                m.redraw();
              }}
            />
          </div>

          {this.loading ? (
            this.renderSkeleton()
          ) : list.length === 0 ? (
            this.renderEmpty()
          ) : (
            <div className="MpComposer-grid">{list.map((p) => this.renderCard(p))}</div>
          )}
        </section>

        {!this.loading && this.renderTokens()}
      </div>
    );
  }

  renderCard(p: Package) {
    const color = this.colorFor(p.package_name);
    const revoked = !!p.license_revoked_at;
    return (
      <div className="MpComposer-card" key={p.id}>
        <div className="MpComposer-cardHead">
          <div className="MpComposer-cardIcon" style={{ '--mp-icon-bg': color + '1f', '--mp-icon-fg': color } as any}>
            {p.product_image ? <img {...mpImage(p.product_image)} alt="" loading="lazy" /> : <i className="fab fa-php" />}
          </div>
          <div className="MpComposer-cardMain">
            <h3 className="MpComposer-cardTitle">{p.product_name}</h3>
            <div className="MpComposer-cardChips">
              <code className="MpComposer-pkgName">{p.package_name}</code>
              {p.version && (
                <span className="MpChip">
                  <i className="fas fa-code-branch" /> {p.version}
                </span>
              )}
              {p.license_kind && !revoked && this.renderBillingChip(p)}
              {revoked && (
                <span className="MpChip MpChip--revoked">
                  <i className="fas fa-ban" /> {this.t('license_revoked')}
                </span>
              )}
            </div>
          </div>
          {/* Sem nome de pacote válido não há comando para colar: o botão some
              em vez de oferecer uma cópia que o validador recusaria. */}
          {composerRequire(p.package_name) && (
            <button
              type="button"
              className="MpBtn MpBtn--ghost MpBtn--small"
              onclick={() => this.copyCommandText(composerRequire(p.package_name))}
              title={this.t('copy_require') as unknown as string}
            >
              {/* eslint-disable-next-line i18n/no-hardcoded-text -- "require" é palavra-chave do comando composer */}
              <i className="fas fa-copy" /> require
            </button>
          )}
        </div>

        {p.license_key && !revoked && (
          <div className="MpComposer-license">
            <i className="fas fa-key" />
            <code onclick={() => this.copyOpaque(p.license_key!)} title={this.t('copy_license') as unknown as string}>
              {p.license_key}
            </code>
            <button type="button" className="MpBtn MpBtn--ghost MpBtn--tiny" onclick={() => this.copyOpaque(p.license_key!)}>
              <i className="fas fa-copy" />
            </button>
          </div>
        )}

        {revoked && (
          <div className="MpComposer-licenseRevoked">
            <div className="MpComposer-licenseRevoked-text">
              <i className="fas fa-exclamation-triangle" />
              <span>{this.t('license_revoked_hint') || 'Chave revogada pelo administrador.'}</span>
            </div>
            {p.can_regenerate && (
              <button type="button" className="MpBtn MpBtn--primary MpBtn--small" onclick={() => this.regenerateLicense(p)}>
                <i className="fas fa-sync-alt" /> {this.t('regenerate') || 'Gerar nova chave'}
              </button>
            )}
          </div>
        )}

        <div className="MpComposer-cardFoot">
          <span>
            <i className="fas fa-receipt" /> {p.order_reference}
          </span>
          {p.package_name && (
            <span className="MpComposer-cardFoot-meta">
              {/* eslint-disable-next-line i18n/no-hardcoded-text -- "Composer" é nome de produto */}
              <i className="fab fa-php" /> via Composer
            </span>
          )}
        </div>
      </div>
    );
  }

  renderBillingChip(p: Package) {
    // Mostra "Mensal", "Anual" ou "Vitalícia" baseado no billing_cycle real,
    // não mais um label genérico "Licença mensal/anual".
    const cycle = p.billing_cycle ?? 'one_time';
    if (cycle === 'monthly') {
      return (
        <span className="MpChip MpChip--sub">
          <i className="fas fa-sync-alt" /> {this.t('billing_monthly') || 'Mensal'}
        </span>
      );
    }
    if (cycle === 'yearly') {
      return (
        <span className="MpChip MpChip--sub">
          <i className="fas fa-sync-alt" /> {this.t('billing_yearly') || 'Anual'}
        </span>
      );
    }
    return (
      <span className="MpChip MpChip--ot">
        <i className="fas fa-infinity" /> {this.t('billing_lifetime') || 'Vitalícia'}
      </span>
    );
  }

  renderSetup(activeToken: TokenRow | undefined) {
    const tokenSample =
      this.lastToken ||
      (activeToken ? (this.t('setup_token_placeholder') as unknown as string) : (this.t('setup_token_create_hint') as unknown as string));
    const composerCli = `composer config repositories.${this.authHost.split('.')[0]} composer ${this.repositoryUrl}
composer config --auth http-basic.${this.authHost} token ${tokenSample}`;
    const composerJson = `"repositories": [
  {
    "type": "composer",
    "url": "${this.repositoryUrl}"
  }
]`;
    const authJson = `{
  "http-basic": {
    "${this.authHost}": {
      "username": "token",
      "password": "${tokenSample}"
    }
  }
}`;

    return (
      <section className="MpComposer-setup" id="composer-setup">
        <div className="MpComposer-setupHead">
          <div>
            <h2>{this.t('setup') || 'Configuração do Composer'}</h2>
            <p>{this.t('setup_hint') || 'Siga os 3 passos no seu servidor ou projeto local.'}</p>
          </div>
        </div>

        <div className="MpComposer-setupEm">
          <i className="fas fa-plug" />
          <div>
            <strong>{this.t('setup_em_title') || 'Prefere usar o Flarum Extension Manager?'}</strong>
            <p>
              {this.t('setup_em_hint') ||
                'Você pode registrar este repositório direto no admin do seu Flarum em Extensões → Ajustes (Extension Manager). Cole a URL do repositório e o token abaixo e o EM cuida do composer.json/auth.json automaticamente.'}
            </p>
          </div>
        </div>

        <div className="MpComposer-setupStep">
          <div className="MpComposer-setupStep-head">
            <strong>
              <span className="MpComposer-stepNum">1</span> {this.t('setup_step1') || 'Registre o repositório (CLI)'}
            </strong>
            <button type="button" className="MpBtn MpBtn--ghost MpBtn--small" onclick={() => this.copyLines(composerCli)}>
              <i className="fas fa-copy" /> {this.t('copy') || 'Copiar'}
            </button>
          </div>
          <pre>{composerCli}</pre>
          <small>{this.t('setup_step1_hint')}</small>
        </div>

        <div className="MpComposer-setupStep">
          <div className="MpComposer-setupStep-head">
            <strong>
              <span className="MpComposer-stepNum">2</span> {this.t('setup_step2') || 'Ou edite manualmente'}
            </strong>
          </div>
          <div className="MpComposer-setupPair">
            <div>
              {/* eslint-disable-next-line i18n/no-hardcoded-text -- nome de arquivo */}
              <div className="MpComposer-setupSubhead">composer.json</div>
              <pre>{composerJson}</pre>
              <button type="button" className="MpBtn MpBtn--ghost MpBtn--small" onclick={() => this.copyFile(composerJson)}>
                <i className="fas fa-copy" /> {this.t('copy') || 'Copiar'}
              </button>
            </div>
            <div>
              {/* eslint-disable-next-line i18n/no-hardcoded-text -- nome de arquivo */}
              <div className="MpComposer-setupSubhead">auth.json</div>
              <pre>{authJson}</pre>
              <button type="button" className="MpBtn MpBtn--ghost MpBtn--small" onclick={() => this.copyFile(authJson)}>
                <i className="fas fa-copy" /> {this.t('copy') || 'Copiar'}
              </button>
            </div>
          </div>
        </div>

        <div className="MpComposer-setupStep">
          <div className="MpComposer-setupStep-head">
            <strong>
              <span className="MpComposer-stepNum">3</span> {this.t('setup_step3') || 'Instale o pacote'}
            </strong>
          </div>
          <pre>composer require {this.packages[0]?.package_name || 'vendor/pacote'}</pre>
        </div>
      </section>
    );
  }

  renderTokens() {
    const active = this.tokens.filter((t) => !t.revoked_at);
    const revoked = this.tokens.filter((t) => t.revoked_at);

    return (
      <section className="MpComposer-section">
        <div className="MpComposer-sectionHead">
          <h2>{this.t('tokens') || 'Tokens de acesso'}</h2>
          <span className="MpComposer-count">
            {active.length} {this.t('tokens_active') || 'ativos'}
          </span>
        </div>
        <p className="MpComposer-sectionHint">{this.t('tokens_hint')}</p>

        {this.lastToken && (
          <div className="MpComposer-newToken">
            <div className="MpComposer-newToken-text">
              <strong>{this.t('new_token_title')}</strong>
              <small>{this.t('new_token_hint')}</small>
            </div>
            <code>{this.lastToken}</code>
            <button type="button" className="MpBtn MpBtn--primary MpBtn--small" onclick={() => this.copyOpaque(this.lastToken!)}>
              <i className="fas fa-copy" /> {this.t('copy')}
            </button>
            <button
              type="button"
              className="MpComposer-newToken-close"
              onclick={() => {
                this.lastToken = null;
                m.redraw();
              }}
              title={this.t('dismiss') as unknown as string}
            >
              <i className="fas fa-times" />
            </button>
          </div>
        )}

        <div className="MpComposer-createToken">
          <input
            className="MpComposer-input"
            placeholder={this.t('token_name_placeholder') as unknown as string}
            value={this.newName}
            oninput={(e: InputEvent) => {
              this.newName = (e.target as HTMLInputElement).value;
              m.redraw();
            }}
          />
          <Button className="MpBtn MpBtn--primary" loading={this.creating} onclick={() => this.createToken()}>
            <i className="fas fa-plus" /> {this.t('create_token')}
          </Button>
        </div>

        {active.length > 0 && (
          <div className="MpComposer-tokenList">
            {active.map((t) => (
              <div className="MpComposer-tokenRow" key={t.id}>
                <div className="MpComposer-tokenInfo">
                  <strong>{t.name}</strong>
                  <code>{t.preview}</code>
                </div>
                <div className="MpComposer-tokenMeta">
                  <small>
                    <i className="fas fa-clock" />{' '}
                    {t.last_used_at ? new Date(t.last_used_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '-'}
                  </small>
                  <button type="button" className="MpBtn MpBtn--ghost MpBtn--small" onclick={() => this.revokeToken(t.id)}>
                    <i className="fas fa-ban" /> {this.t('revoke')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {revoked.length > 0 && (
          <details className="MpComposer-revokedList">
            <summary>{this.t('revoked_n', { count: revoked.length })}</summary>
            <div className="MpComposer-tokenList">
              {revoked.map((t) => (
                <div className="MpComposer-tokenRow is-revoked" key={t.id}>
                  <div className="MpComposer-tokenInfo">
                    <strong>{t.name}</strong>
                    <code>{t.preview}</code>
                  </div>
                  <small>{t.revoked_at && new Date(t.revoked_at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</small>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>
    );
  }

  /** Espelha o .MpComposer-card real: ícone + nome/chips + ação + rodapé. */
  renderSkeleton() {
    return (
      <div className="MpComposer-grid MpSkel-mirror" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={String(i)} className="MpComposer-card">
            <div className="MpComposer-cardHead">
              <div className="MpSkel MpSkel--cardIcon" />
              <div className="MpComposer-cardMain">
                <div className="MpSkel MpSkel--line MpSkel--w-60" />
                <div className="MpSkel-chips">
                  <div className="MpSkel MpSkel--chip MpSkel--chip-md" />
                  <div className="MpSkel MpSkel--chip MpSkel--chip-sm" />
                </div>
              </div>
              <div className="MpSkel MpSkel--qty" />
            </div>
            <div className="MpComposer-cardFoot">
              <div className="MpSkel MpSkel--line MpSkel--tx-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  renderEmpty() {
    return (
      <div className="MpComposer-empty">
        <i className="fab fa-php" />
        <p>{this.t('empty')}</p>
        <a href={app.route('marketplace.shop')} config={m.route.link} className="MpBtn MpBtn--primary">
          <i className="fas fa-store" /> {this.t('go_shop') || 'Ir à loja'}
        </a>
      </div>
    );
  }
}
