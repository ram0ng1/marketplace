import Component from 'flarum/common/Component';
import type { ComponentAttrs } from 'flarum/common/Component';

declare const m: any;

export interface MpSortOption {
  key: string;
  label: string;
}

export interface MpSortDropdownAttrs extends ComponentAttrs {
  options: MpSortOption[];
  currentKey: string;
  onChange: (key: string) => void;
  /** Largura mínima do painel aberto. Default 180px (alinha com avocado). */
  minWidth?: number;
}

/**
 * Dropdown de ordenação visualmente alinhado ao tema Avocado:
 * trigger pill com chevron, painel suspenso com check no item ativo,
 * close-on-outside-click. Não depende do avocado estar instalado —
 * copiamos a estrutura e estilizamos via classes MpShop-sort* nas
 * tokens do design system do marketplace.
 */
export default class MpSortDropdown extends Component<MpSortDropdownAttrs> {
  private open: boolean = false;
  private rootEl: HTMLElement | null = null;
  private outsideHandler: ((e: MouseEvent) => void) | null = null;

  oncreate(vnode: any) {
    super.oncreate(vnode);
    this.rootEl = vnode.dom as HTMLElement;
    this.outsideHandler = (e: MouseEvent) => {
      if (!this.open) return;
      if (this.rootEl && !this.rootEl.contains(e.target as Node)) {
        this.open = false;
        m.redraw();
      }
    };
    document.addEventListener('mousedown', this.outsideHandler);
  }

  onremove(vnode: any) {
    super.onremove(vnode);
    if (this.outsideHandler) {
      document.removeEventListener('mousedown', this.outsideHandler);
      this.outsideHandler = null;
    }
  }

  view() {
    const { options, currentKey, onChange, minWidth } = this.attrs;
    const current = options.find((o) => o.key === currentKey) || options[0];
    const label = current?.label ?? currentKey;

    return (
      <div className="MpShop-sortWrap">
        <button
          type="button"
          className={`MpShop-sortTrigger${this.open ? ' is-open' : ''}`}
          onclick={() => {
            this.open = !this.open;
            m.redraw();
          }}
          aria-haspopup="listbox"
          aria-expanded={this.open}
        >
          {label}
          <i className={`fas fa-chevron-${this.open ? 'up' : 'down'}`} aria-hidden="true" />
        </button>

        {this.open && (
          <div className="MpShop-sortDropdown" role="listbox" style={minWidth ? { minWidth: `${minWidth}px` } : undefined}>
            {options.map((option) => {
              const isActive = currentKey === option.key;
              return (
                <button
                  type="button"
                  key={option.key}
                  role="option"
                  aria-selected={isActive}
                  className={`MpShop-sortOption${isActive ? ' is-active' : ''}`}
                  onclick={() => {
                    this.open = false;
                    onChange(option.key);
                  }}
                >
                  <span className="MpShop-sortOption-check">{isActive && <i className="fas fa-check" aria-hidden="true" />}</span>
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
}
