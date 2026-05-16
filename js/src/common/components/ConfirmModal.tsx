import app from 'flarum/forum/app';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';

interface Attrs extends IInternalModalAttrs {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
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

  content() {
    return (
      <div className="Modal-body">
        <p className="MarketplaceConfirmModal-message">{this.attrs.message}</p>
      </div>
    );
  }

  oncreate(vnode: any) {
    super.oncreate(vnode);
    requestAnimationFrame(() => {
      (this.element.querySelector('[data-confirm-action="confirm"]') as HTMLElement | null)?.focus();
    });
  }

  view() {
    const base = super.view();
    return base;
  }

  /**
   * Footer custom — Modal do Flarum não renderiza footer por padrão. A gente
   * intercepta via `content()` e devolve o body+footer juntos para manter o
   * visual consistente com modais maiores.
   */
  componentDid() {}
}

// Override do content() para incluir footer com os botões padrão.
(ConfirmModal.prototype as any).content = function () {
  const danger = !!this.attrs.danger;
  const confirmLabel =
    this.attrs.confirmLabel ||
    (app.translator.trans('ramon-marketplace.lib.confirm.confirm') as unknown as string) ||
    'Confirmar';
  const cancelLabel =
    this.attrs.cancelLabel ||
    (app.translator.trans('ramon-marketplace.lib.confirm.cancel') as unknown as string) ||
    'Cancelar';

  return (
    <div className="Modal-body">
      <p className="MarketplaceConfirmModal-message">{this.attrs.message}</p>
      <div className="MarketplaceConfirmModal-actions">
        <Button className="Button" onclick={() => this.hide()}>
          {cancelLabel}
        </Button>
        <Button
          className={'Button ' + (danger ? 'Button--danger' : 'Button--primary')}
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
};
