import app from 'flarum/common/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';

interface Attrs extends IInternalModalAttrs {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Ação intermediária opcional (ex.: "Desativar" ao lado de "Excluir"). */
  secondaryLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onSecondary?: () => void;
}

/**
 * Modal de confirmação compartilhado. Substitui o nativo `window.confirm`,
 * que quebra o estilo do admin e não suporta tradução nem variantes danger.
 *
 * Uso:
 *   app.modal.show(ConfirmModal, {
 *     title: 'Excluir cupom',
 *     message: 'Esta ação não pode ser desfeita.',
 *     danger: true,
 *     onConfirm: () => doDelete(),
 *   });
 */
export default class ConfirmModal extends Modal<Attrs> {
  className() {
    return 'Modal--small MarketplaceConfirmModal';
  }

  title() {
    return this.attrs.title;
  }

  /**
   * Renderiza body + footer juntos. O Modal base do Flarum não expõe slot
   * de footer, então emitimos os botões dentro do mesmo bloco do body.
   */
  content() {
    const danger = !!this.attrs.danger;
    const confirmLabel =
      this.attrs.confirmLabel || (app.translator.trans('ramon-marketplace.lib.confirm.confirm') as unknown as string) || 'Confirmar';
    const cancelLabel = this.attrs.cancelLabel || (app.translator.trans('ramon-marketplace.lib.confirm.cancel') as unknown as string) || 'Cancelar';

    return (
      <div className="Modal-body">
        <p className="MarketplaceConfirmModal-message">{this.attrs.message}</p>
        <div className="MarketplaceConfirmModal-actions">
          {/* Mantém a classe `Button` core junto de `.MpBtn`: este modal é
              compartilhado com o admin (via confirmAsync), que não importa
              o design system de pills do forum (mp-design.less) — sem o
              `Button` core os botões ficariam sem chrome nenhum lá. */}
          <Button className="Button MpBtn MpBtn--ghost" onclick={() => this.hide()}>
            {cancelLabel}
          </Button>
          {this.attrs.secondaryLabel && (
            <Button
              className="Button MpBtn MpBtn--outline"
              onclick={() => {
                this.attrs.onSecondary?.();
                this.hide();
              }}
            >
              {this.attrs.secondaryLabel}
            </Button>
          )}
          <Button
            className={'Button MpBtn ' + (danger ? 'Button--danger MpBtn--danger' : 'Button--primary MpBtn--primary')}
            data-confirm-action="confirm"
            onclick={() => {
              this.attrs.onConfirm();
              this.hide();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    );
  }

  oncreate(vnode: any) {
    super.oncreate(vnode);
    requestAnimationFrame(() => {
      (this.element.querySelector('[data-confirm-action="confirm"]') as HTMLElement | null)?.focus();
    });
  }
}
