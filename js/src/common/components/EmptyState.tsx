import Component from 'flarum/common/Component';

interface EmptyStateAttrs {
  icon?: string;
  title: string;
  description?: string;
  cta?: {
    label: string;
    onclick: () => void;
    icon?: string;
  };
}

/**
 * Empty state — usado quando uma listagem vem vazia. Ícone + título +
 * descrição + CTA opcional. Mais informativo que apenas "Nenhum registro".
 */
export default class EmptyState extends Component<EmptyStateAttrs> {
  view() {
    return (
      <div className="MarketplaceEmptyState">
        <div className="MarketplaceEmptyState-icon">
          <i className={`fas ${this.attrs.icon || 'fa-inbox'}`} />
        </div>
        <h3 className="MarketplaceEmptyState-title">{this.attrs.title}</h3>
        {this.attrs.description && <p className="MarketplaceEmptyState-description">{this.attrs.description}</p>}
        {this.attrs.cta && (
          <button type="button" className="Button Button--primary MarketplaceEmptyState-cta" onclick={this.attrs.cta.onclick}>
            {this.attrs.cta.icon && <i className={`fas ${this.attrs.cta.icon}`} />}
            {this.attrs.cta.label}
          </button>
        )}
      </div>
    );
  }
}
