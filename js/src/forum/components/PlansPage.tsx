import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import extractText from 'flarum/common/utils/extractText';
import type Mithril from 'mithril';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { formatMoneyParts } from '../../common/utils/currency';
import { cartStore } from '../../common/utils/cartStore';

declare const m: any;

type Plan = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  features: string[] | string | null;
  price: number;
  price_yearly: number | null;
  billing_cycle: 'one_time' | 'monthly' | 'yearly';
  image: string | null;
  grants_group: string | null;
  is_current: boolean;
};

/**
 * Pagina publica de planos (tiers). Cada plano e um produto que concede um
 * grupo do Flarum e/ou dispara acoes; o admin define preco e ciclo (mensal ou
 * unico). Assinar adiciona ao carrinho e leva ao checkout.
 */
export default class PlansPage extends Page {
  plans: Plan[] = [];
  loading = true;
  error = false;
  adding: number | null = null;
  billing: 'monthly' | 'annual' = 'monthly';

  oninit(vnode: Mithril.Vnode) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpPlansPage';
    app.setTitle(extractText(this.t('title')));
    this.fetch();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.plans.' + k, vars);
  }

  async fetch() {
    this.loading = true;
    this.error = false;
    m.redraw();
    try {
      const r = await apiPreload('plans', '/marketplace/plans');
      this.plans = (r.data ?? []) as Plan[];
    } catch (e) {
      this.error = true;
      console.warn('[marketplace plans] fetch failed:', e);
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  featureList(p: Plan): string[] {
    const f = p.features;
    if (Array.isArray(f)) return f.filter(Boolean).map(String);
    if (typeof f === 'string')
      return f
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
    return [];
  }

  cycleLabel(p: Plan): string {
    if (p.billing_cycle === 'monthly') return (this.t('per_month') as unknown as string) || '/mes';
    if (p.billing_cycle === 'yearly') return (this.t('per_year') as unknown as string) || '/ano';
    return (this.t('one_time') as unknown as string) || 'pagamento unico';
  }

  /** Algum plano oferece preço anual? Só então o toggle Mensal/Anual aparece. */
  hasAnnual(): boolean {
    return this.plans.some((p) => (p.price_yearly ?? 0) > 0);
  }

  /** Maior desconto anual entre os planos (para o selo "-X%"). */
  savingsPct(): number {
    let best = 0;
    for (const p of this.plans) {
      if ((p.price_yearly ?? 0) > 0 && p.price > 0) {
        const pct = Math.round((1 - p.price_yearly! / 12 / p.price) * 100);
        if (pct > best) best = pct;
      }
    }
    return best;
  }

  /** Valor exibido conforme o ciclo escolhido (anual mostra o equivalente mensal). */
  displayAmount(p: Plan): number {
    if (this.billing === 'annual' && (p.price_yearly ?? 0) > 0) return p.price_yearly! / 12;
    return p.price;
  }

  /** Sufixo do preço (/mês, /ano ou único). */
  displayPeriod(p: Plan): string {
    if (p.billing_cycle === 'one_time') return (this.t('one_time') as unknown as string) || 'pagamento unico';
    if (this.billing === 'annual' && (p.price_yearly ?? 0) > 0) return (this.t('per_month') as unknown as string) || '/mes';
    return this.cycleLabel(p);
  }

  /** Nota sob o preço: cobrado mensal/anualmente ou "para sempre" (grátis). */
  billNote(p: Plan): string {
    if (p.billing_cycle === 'one_time') return '';
    if (p.price === 0 && !(p.price_yearly ?? 0)) return (this.t('bill_forever') as unknown as string) || '';
    if (this.billing === 'annual' && (p.price_yearly ?? 0) > 0) return (this.t('billed_annually') as unknown as string) || '';
    return (this.t('billed_monthly') as unknown as string) || '';
  }

  async subscribe(p: Plan) {
    this.adding = p.id;
    m.redraw();
    try {
      await cartStore.add(p.id, 1);
      m.route.set(app.route('marketplace.checkout'));
    } catch (err: any) {
      const code = err?.response?.error ?? '';
      if (code === 'already_owned') {
        app.alerts.show({ type: 'warning' }, this.t('already_have') || 'Voce ja tem este plano.');
      } else {
        app.alerts.show({ type: 'error' }, this.t('add_error') || 'Nao foi possivel iniciar a assinatura.');
      }
    } finally {
      this.adding = null;
      m.redraw();
    }
  }

  /** Tier em destaque ("Mais popular"): o do meio quando há 3+ planos. */
  featuredIndex(): number {
    return this.plans.length >= 3 ? Math.floor(this.plans.length / 2) : -1;
  }

  view() {
    const hasPlans = !this.loading && !this.error && this.plans.length > 0;
    const featured = this.featuredIndex();

    return (
      <div className="MpShop MpPlansPage">
        {MpNavHelper()}

        <section className="MpPlans">
          <header className="MpPlans-head">
            <span className="MpPlans-eyebrow">{this.t('eyebrow')}</span>
            <h1 className="MpPlans-title">{this.t('title')}</h1>
            <p className="MpPlans-sub">{this.t('subtitle')}</p>
            {hasPlans && this.hasAnnual() && this.renderBillingToggle()}
          </header>

          {this.loading ? (
            <div className="MpPlans-grid">
              {/* Mesma ordem do card real: nome, tagline, preço, nota, CTA, features. */}
              {[0, 1, 2].map((i) => (
                <div className="MpPlan MpPlan--skeleton MpSkel-mirror" key={i} aria-hidden="true">
                  <div className="MpSkel MpSkel--title" />
                  <div className="MpSkel MpSkel--line MpSkel--w-60" />
                  <div className="MpSkel MpSkel--price" />
                  <div className="MpSkel MpSkel--line MpSkel--w-40" />
                  <div className="MpSkel MpSkel--cta" />
                  <div className="MpSkel MpSkel--line" />
                  <div className="MpSkel MpSkel--line" />
                  <div className="MpSkel MpSkel--line MpSkel--w-60" />
                </div>
              ))}
            </div>
          ) : this.error ? (
            <div className="MpPlans-empty">
              <i className="fas fa-exclamation-triangle" />
              <p>{this.t('load_error') || 'Nao foi possivel carregar os planos.'}</p>
              <Button className="Button" onclick={() => this.fetch()}>
                {app.translator.trans('core.lib.error.try_again')}
              </Button>
            </div>
          ) : this.plans.length === 0 ? (
            <div className="MpPlans-empty">
              <i className="fas fa-layer-group" />
              <p>{this.t('empty') || 'Nenhum plano disponivel.'}</p>
            </div>
          ) : (
            <div className={'MpPlans-grid MpPlans-grid--n' + Math.min(this.plans.length, 4)}>
              {this.plans.map((p, i) => this.renderCard(p, i === featured))}
            </div>
          )}

          {hasPlans && (
            <p className="MpPlans-foot">
              <i className="fas fa-lock" /> {this.t('secure_note')}
            </p>
          )}
        </section>
      </div>
    );
  }

  renderBillingToggle() {
    const save = this.savingsPct();
    return (
      <div className={'MpPlans-toggle' + (this.billing === 'annual' ? ' is-annual' : '')}>
        <span className="MpPlans-toggleThumb" />
        <button className={'MpPlans-toggleBtn' + (this.billing === 'monthly' ? ' is-active' : '')} onclick={() => (this.billing = 'monthly')}>
          {this.t('billing_monthly')}
        </button>
        <button className={'MpPlans-toggleBtn' + (this.billing === 'annual' ? ' is-active' : '')} onclick={() => (this.billing = 'annual')}>
          {this.t('billing_annual')}
          {save > 0 && <span className="MpPlans-save">-{save}%</span>}
        </button>
      </div>
    );
  }

  ctaLabel(p: Plan): string {
    if (p.is_current) return (this.t('current') as unknown as string) || 'Plano atual';
    if (p.billing_cycle === 'one_time') return (this.t('buy') as unknown as string) || 'Comprar';
    return (this.t('subscribe') as unknown as string) || 'Assinar';
  }

  renderCard(p: Plan, featured: boolean) {
    const features = this.featureList(p);
    const note = this.billNote(p);
    const price = formatMoneyParts(this.displayAmount(p));
    const cls = 'MpPlan' + (featured ? ' is-featured' : '') + (p.is_current ? ' is-current' : '');
    return (
      <article className={cls} key={p.id}>
        {featured && <span className="MpPlan-badge">{this.t('popular') || 'Mais popular'}</span>}

        <span className="MpPlan-name">{p.name}</span>
        {p.description && <p className="MpPlan-tagline">{p.description}</p>}

        <div className="MpPlan-price">
          <span className="MpPlan-currency">{price.symbol}</span>
          <span className="MpPlan-amount">{price.value}</span>
          <span className="MpPlan-period">{this.displayPeriod(p)}</span>
        </div>
        <p className="MpPlan-billnote">{note}</p>

        <button className="MpPlan-cta" disabled={p.is_current || this.adding === p.id} onclick={() => this.subscribe(p)}>
          {this.adding === p.id ? <LoadingIndicator display="inline" size="small" /> : this.ctaLabel(p)}
        </button>

        {features.length > 0 && (
          <ul className="MpPlan-features">
            {features.map((f, i) => (
              <li key={i}>
                <i className="fas fa-check" /> {f}
              </li>
            ))}
          </ul>
        )}
        {p.grants_group && (
          <div className="MpPlan-grants">
            <i className="fas fa-user-shield" /> {this.t('grants', { group: p.grants_group }) || p.grants_group}
          </div>
        )}
      </article>
    );
  }
}
