import app from 'flarum/admin/app';

interface Attrs {
  page: any;
}

export default class SettingsView {
  attrs!: Attrs;

  oninit(vnode: { attrs: Attrs }) {
    this.attrs = vnode.attrs;
  }

  /** Proxy to the parent ExtensionPage's setting stream. */
  setting(key: string) {
    return this.attrs.page.setting(key);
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
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.shop_path_hint')}
            </p>
          </div>

          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.physical_enabled')() === '1'}
                onchange={(e: Event) =>
                  this.setting('marketplace.physical_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')
                }
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.physical_enabled')}
            </label>
            <p className="helpText">
              {app.translator.trans('ramon-marketplace.admin.settings.physical_enabled_hint')}
            </p>
          </div>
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
                onchange={(e: Event) =>
                  this.setting('marketplace.stripe_enabled')((e.target as HTMLInputElement).checked ? '1' : '0')
                }
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.stripe_enabled')}
            </label>
          </div>
          {this.select('marketplace.stripe_mode', 'stripe_mode', ['test', 'live'])}
          {this.field('marketplace.stripe_publishable_key', 'stripe_publishable_key')}
          {this.field('marketplace.stripe_secret_key', 'stripe_secret_key', 'password')}
          {this.field('marketplace.stripe_webhook_secret', 'stripe_webhook_secret', 'password')}
          <p className="helpText">
            {app.translator.trans('ramon-marketplace.admin.settings.webhook_url')}:{' '}
            <code>{app.forum.attribute('apiUrl')}/marketplace/stripe/webhook</code>
          </p>
        </section>

        <section className="MarketplaceSettings-section">
          <h3>{app.translator.trans('ramon-marketplace.admin.settings.reviews')}</h3>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.allow_reviews')() === '1'}
                onchange={(e: Event) =>
                  this.setting('marketplace.allow_reviews')((e.target as HTMLInputElement).checked ? '1' : '0')
                }
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.allow_reviews')}
            </label>
          </div>
          <div className="Form-group">
            <label>
              <input
                type="checkbox"
                checked={this.setting('marketplace.require_purchase_to_review')() === '1'}
                onchange={(e: Event) =>
                  this.setting('marketplace.require_purchase_to_review')(
                    (e.target as HTMLInputElement).checked ? '1' : '0'
                  )
                }
              />{' '}
              {app.translator.trans('ramon-marketplace.admin.settings.require_purchase')}
            </label>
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
        <select
          className="FormControl"
          value={this.setting(key)()}
          onchange={(e: Event) => this.setting(key)((e.target as HTMLSelectElement).value)}
        >
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </div>
    );
  }
}
