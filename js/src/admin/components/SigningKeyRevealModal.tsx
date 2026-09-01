import app from 'flarum/admin/app';
import { copySnippet } from '../../common/utils/clipboard';
import Modal, { IInternalModalAttrs } from 'flarum/common/components/Modal';
import Button from 'flarum/common/components/Button';

declare const m: any;

interface Attrs extends IInternalModalAttrs {
  generatedKey: string;
  configKey: string;
  rotation?: boolean;
}

const t = (key: string, fallback: string): string =>
  (app.translator.trans('ramon-marketplace.admin.settings.' + key) as unknown as string) || fallback;

/**
 * Diálogo de exibição única do segredo `marketplace_key` recém-gerado. O
 * valor só existe em `this.attrs` enquanto o modal vive; ao fechar é
 * higienizado, e o handler de `pagehide` cobre o caso de restauração via
 * BFCache (Firefox/Safari) — navegar "voltar" não re-expõe a chave.
 */
export default class SigningKeyRevealModal extends Modal<Attrs> {
  private copied = false;
  private pageHideHandler?: (e: PageTransitionEvent) => void;

  className() {
    return 'Modal--medium MpAdminModal MpAdminModal--md SigningKeyRevealModal';
  }

  title() {
    return t('signing_key_reveal_title', 'Chave gerada - cole em config.php');
  }

  oncreate(vnode: any) {
    super.oncreate(vnode);
    this.pageHideHandler = (e: PageTransitionEvent) => {
      if (e.persisted) this.scrub();
    };
    window.addEventListener('pagehide', this.pageHideHandler);
  }

  onremove(vnode: any) {
    this.scrub();
    if (this.pageHideHandler) {
      window.removeEventListener('pagehide', this.pageHideHandler);
      this.pageHideHandler = undefined;
    }
    super.onremove(vnode);
  }

  private scrub() {
    if (this.attrs && this.attrs.generatedKey) this.attrs.generatedKey = '';
  }

  content() {
    const key = this.attrs.generatedKey || '';
    const snippet = key ? `'${this.attrs.configKey}' => '${key}',` : '';

    return (
      <div className="MpAdminModal-inner">
        <div className="Modal-body">
          <p>
            {t(
              'signing_key_reveal_intro',
              'Adicione a linha abaixo ao array de config.php do Flarum (na raiz da instalação) e salve o arquivo. Esta chave NÃO será mostrada de novo.'
            )}
          </p>

          {this.attrs.rotation && (
            <div className="Alert Alert--warning">
              {t(
                'signing_key_reveal_rotation',
                'Rotação: ao salvar uma chave diferente da atual, o par Ed25519 existente é descartado e um novo é gerado na próxima assinatura - clientes com a chave pública antiga param de validar.'
              )}
            </div>
          )}

          <div className="Alert Alert--error">
            <strong>{t('signing_key_reveal_warning_title', 'Guarde com cuidado')}</strong>
            <p style={{ margin: '4px 0 0' }}>
              {t(
                'signing_key_reveal_warning',
                'Quem tiver esta chave somada à tabela settings consegue forjar respostas de verificação de licença. Não a comite no git nem a cole em canais inseguros.'
              )}
            </p>
          </div>

          <label style={{ display: 'block', fontWeight: 600, marginTop: 12 }}>{t('signing_key_reveal_snippet_label', 'Linha para config.php')}</label>
          <pre
            style={{
              padding: '10px 12px',
              background: 'var(--control-bg, rgba(0,0,0,0.05))',
              borderRadius: '4px',
              overflowX: 'auto',
              userSelect: 'all',
            }}
          >
            <code>{snippet}</code>
          </pre>
        </div>
        <div className="MpAdminModal-footer">
          <Button className="Button" icon="fas fa-copy" onclick={() => this.copy(snippet)}>
            {this.copied ? t('signing_key_reveal_copied', 'Copiado!') : t('signing_key_reveal_copy', 'Copiar')}
          </Button>
          <Button className="Button Button--primary" onclick={() => this.hide()}>
            {t('signing_key_reveal_close', 'Fechar')}
          </Button>
        </div>
      </div>
    );
  }

  /** ClickFix: snippet vai para um arquivo de config, não para o shell. */
  async copy(snippet: string) {
    if (!(await copySnippet(snippet))) {
      /* clipboard negado ou conteúdo recusado — o texto segue na tela para cópia manual */
      return;
    }
    this.copied = true;
    m.redraw();
    setTimeout(() => {
      this.copied = false;
      m.redraw();
    }, 2000);
  }
}
