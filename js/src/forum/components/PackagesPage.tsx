import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import { api } from '../../common/utils/api';

type Package = {
  id: number;
  package_name: string;
  product_name: string;
  version: string | null;
  version_updated_at: string | null;
  order_reference: string;
  purchased_at: string;
  license_key: string | null;
  license_kind: 'subscription' | 'one_time' | null;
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
  /** Token em texto claro, só exibido ao usuário logo após a criação */
  lastToken: string | null = null;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage MarketplacePackagesPage';
    if (!app.session.user) { m.route.set('/'); return; }
    this.load();
  }

  async load() {
    this.loading = true;
    const [p, t] = await Promise.all([
      api('GET', '/marketplace/my/packages'),
      api('GET', '/marketplace/my/tokens'),
    ]);
    this.packages = p.data ?? [];
    this.tokens = t.data ?? [];
    this.loading = false;
    m.redraw();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.packages.' + k, vars);
  }

  get repositoryUrl(): string {
    const forumUrl = app.forum.attribute('baseUrl') || window.location.origin;
    return forumUrl.replace(/\/$/, '') + '/api/marketplace/composer';
  }

  get authHost(): string {
    const forumUrl = app.forum.attribute('baseUrl') || window.location.origin;
    return new URL(forumUrl).host;
  }

  async createToken() {
    if (this.creating) return;
    this.creating = true;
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
    if (!window.confirm(this.t('revoke_confirm') as string)) return;
    try {
      await api('DELETE', `/marketplace/my/tokens/${id}`);
      await this.load();
      app.alerts.show({ type: 'success' }, this.t('revoked'));
    } catch {
      app.alerts.show({ type: 'error' }, this.t('revoke_error'));
    }
  }

  copy(text: string) {
    navigator.clipboard?.writeText(text).then(() => {
      app.alerts.show({ type: 'success' }, this.t('copied'));
    });
  }

  view() {
    return (
      <div className="container MarketplacePackages">
        <header className="MarketplacePackages-header">
          <h1>{this.t('title')}</h1>
          <p>{this.t('subtitle')}</p>
        </header>

        {this.loading ? (
          <LoadingIndicator />
        ) : (
          <div className="MarketplacePackages-body">
            {this.renderPackages()}
            {this.renderSetup()}
            {this.renderTokens()}
          </div>
        )}
      </div>
    );
  }

  renderPackages() {
    if (this.packages.length === 0) {
      return (
        <section className="MarketplacePackages-section">
          <div className="MarketplacePackages-empty">
            <i className="fab fa-php" />
            <p>{this.t('empty')}</p>
            <a className="Button" href={app.route('marketplace.shop')} config={m.route.link}>
              {this.t('go_shop') || 'Ir à loja'}
            </a>
          </div>
        </section>
      );
    }

    return (
      <section className="MarketplacePackages-section">
        <h2>{this.t('available')}</h2>
        <p className="helpText">{this.t('available_hint')}</p>
        <ul className="MarketplacePackages-list">
          {this.packages.map((p) => (
            <li key={p.id}>
              <div className="info">
                <div className="name">
                  <code>{p.package_name}</code>
                  {p.version && <span className="version">{p.version}</span>}
                </div>
                <div className="meta">
                  <span>{p.product_name}</span>
                  <span>·</span>
                  <span>{p.order_reference}</span>
                </div>
                {p.license_key && (
                  <div className="license">
                    <i className="fas fa-key" />
                    <code onclick={() => this.copy(p.license_key!)} title={this.t('copy_license') as string}>
                      {p.license_key}
                    </code>
                    <small>
                      {p.license_kind === 'subscription' ? this.t('license_sub') : this.t('license_ot')}
                    </small>
                  </div>
                )}
              </div>
              <button
                type="button"
                className="Button Button--text"
                title={this.t('copy_require') as string}
                onclick={() => this.copy(`composer require ${p.package_name}`)}
              >
                <i className="fas fa-copy" /> require
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  renderSetup() {
    const activeToken = this.tokens.find((t) => !t.revoked_at);
    const tokenSample = this.lastToken || (activeToken ? '<seu-token>' : '<crie-um-token-abaixo>');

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

    const composerCli = `composer config repositories.${this.authHost.split('.')[0]} composer ${this.repositoryUrl}
composer config --auth http-basic.${this.authHost} token ${tokenSample}`;

    return (
      <section className="MarketplacePackages-section">
        <h2>{this.t('setup')}</h2>
        <p className="helpText">{this.t('setup_hint')}</p>

        <div className="MarketplacePackages-snippet">
          <div className="head">
            <strong>1. {this.t('setup_step1')}</strong>
            <button className="Button Button--text" onclick={() => this.copy(composerCli)}>
              <i className="fas fa-copy" /> {this.t('copy')}
            </button>
          </div>
          <pre>{composerCli}</pre>
          <small>{this.t('setup_step1_hint')}</small>
        </div>

        <div className="MarketplacePackages-snippet">
          <div className="head">
            <strong>2. {this.t('setup_step2')}</strong>
          </div>
          <p className="helpText">{this.t('setup_step2_hint')}</p>
          <div className="MarketplacePackages-snippet-pair">
            <div>
              <div className="sub">composer.json</div>
              <pre>{composerJson}</pre>
              <button className="Button Button--text" onclick={() => this.copy(composerJson)}>
                <i className="fas fa-copy" /> {this.t('copy')}
              </button>
            </div>
            <div>
              <div className="sub">auth.json</div>
              <pre>{authJson}</pre>
              <button className="Button Button--text" onclick={() => this.copy(authJson)}>
                <i className="fas fa-copy" /> {this.t('copy')}
              </button>
            </div>
          </div>
        </div>

        <div className="MarketplacePackages-snippet">
          <div className="head">
            <strong>3. {this.t('setup_step3')}</strong>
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
      <section className="MarketplacePackages-section">
        <h2>{this.t('tokens')}</h2>
        <p className="helpText">{this.t('tokens_hint')}</p>

        {this.lastToken && (
          <div className="MarketplacePackages-newToken">
            <div>
              <strong>{this.t('new_token_title')}</strong>
              <small>{this.t('new_token_hint')}</small>
            </div>
            <code>{this.lastToken}</code>
            <button className="Button Button--primary" onclick={() => this.copy(this.lastToken!)}>
              <i className="fas fa-copy" /> {this.t('copy')}
            </button>
            <button
              className="Button Button--text MarketplacePackages-newToken-close"
              onclick={() => (this.lastToken = null)}
              title={this.t('dismiss') as string}
            >
              <i className="fas fa-times" />
            </button>
          </div>
        )}

        <div className="MarketplacePackages-createToken">
          <input
            className="FormControl"
            placeholder={this.t('token_name_placeholder') as string}
            value={this.newName}
            oninput={(e: InputEvent) => (this.newName = (e.target as HTMLInputElement).value)}
          />
          <Button className="Button Button--primary" loading={this.creating} onclick={() => this.createToken()}>
            <i className="fas fa-plus" /> {this.t('create_token')}
          </Button>
        </div>

        {active.length > 0 && (
          <table className="MarketplacePackages-tokens">
            <thead>
              <tr>
                <th>{this.t('token_name')}</th>
                <th>{this.t('token_preview')}</th>
                <th>{this.t('token_last_used')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {active.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td><code>{t.preview}</code></td>
                  <td>{t.last_used_at ? new Date(t.last_used_at).toLocaleString() : '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="Button Button--text MarketplacePackages-revokeBtn"
                      onclick={() => this.revokeToken(t.id)}
                    >
                      <i className="fas fa-ban" /> {this.t('revoke')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {revoked.length > 0 && (
          <details className="MarketplacePackages-revoked">
            <summary>{this.t('revoked_n', { count: revoked.length })}</summary>
            <table className="MarketplacePackages-tokens">
              <tbody>
                {revoked.map((t) => (
                  <tr key={t.id}>
                    <td>{t.name}</td>
                    <td><code>{t.preview}</code></td>
                    <td>{t.revoked_at && new Date(t.revoked_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </section>
    );
  }
}
