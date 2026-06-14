import app from 'flarum/admin/app';
import { api } from '../../common/utils/api';
import ConfirmModal from '../../common/components/ConfirmModal';
import SigningKeyRevealModal from './SigningKeyRevealModal';

declare const m: any;

interface SigningKeyStatus {
  aead_available: boolean;
  key_present: boolean;
  mode: 'strong' | 'legacy';
  config_key: string;
  healthy: boolean;
}

const t = (key: string, fallback: string): string =>
  (app.translator.trans('ramon-marketplace.admin.settings.' + key) as unknown as string) || fallback;

/**
 * Card admin do estado da chave de assinatura de licenças. Mostra se
 * libsodium AEAD está disponível e se `marketplace_key` foi colada em
 * config.php; oferece gerar um segredo novo para o admin colar à mão.
 *
 * Espelha o EncryptionCard da extensão "verified", mas aqui o segredo é
 * simétrico: nada é persistido — o controller só devolve um valor aleatório.
 */
export default class SigningKeyCard {
  status: SigningKeyStatus | null = null;
  loading = true;
  generating = false;

  oninit() {
    this.refresh();
  }

  async refresh() {
    this.loading = true;
    try {
      const r = await api('GET', '/marketplace/admin/signing-key');
      this.status = (r && r.data) || null;
    } catch (e) {
      this.status = null;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  view() {
    return (
      <section className="MarketplaceSettings-section">
        <h3>
          <i className="fas fa-key" style={{ marginRight: 8, color: 'var(--primary-color)' }} />
          {t('signing_key', 'Chave de assinatura de licenças')}
        </h3>
        <p className="helpText" style={{ marginTop: 0 }}>
          {t(
            'signing_key_hint',
            'O par Ed25519 que assina as respostas de /license/check é guardado cifrado. A chave que protege esse cofre é derivada de `marketplace_key` em config.php - um segredo fora do banco de dados.'
          )}
        </p>
        {this.loading ? <p className="helpText">{t('signing_key_loading', 'Carregando…')}</p> : this.body()}
      </section>
    );
  }

  body() {
    const s = this.status;
    if (!s) {
      return <div className="Alert Alert--error">{t('signing_key_status_unknown', 'Não foi possível carregar o estado da chave.')}</div>;
    }

    if (!s.aead_available) {
      return (
        <div className="Alert Alert--error">
          {t(
            'signing_key_aead_missing',
            'A extensão libsodium (XChaCha20-Poly1305) não está disponível neste servidor - o par de chaves não pode ser cifrado.'
          )}
        </div>
      );
    }

    return (
      <>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: 12 }}>
          {this.badge(t('signing_key_badge_aead', 'libsodium AEAD'), true)}
          {this.badge(t('signing_key_badge_key', 'marketplace_key em config.php'), s.key_present)}
        </div>

        {s.healthy ? (
          <div className="Alert Alert--success">
            {t(
              'signing_key_status_strong',
              'Modo forte: a chave de envelope é derivada de `marketplace_key`. Ler a tabela settings não basta para extrair a chave secreta.'
            )}
          </div>
        ) : (
          <div className="Alert Alert--warning">
            {t(
              'signing_key_status_legacy',
              'Modo legado: sem `marketplace_key`, a chave de envelope é derivada da URL pública do fórum - um valor conhecido. Gere uma chave e cole-a em config.php para fechar essa brecha.'
            )}
          </div>
        )}

        <div className="Form-group" style={{ marginTop: 12 }}>
          <button
            type="button"
            className={'Button ' + (s.key_present ? '' : 'Button--primary')}
            disabled={this.generating}
            onclick={() => this.onGenerate()}
          >
            <i className={this.generating ? 'fas fa-circle-notch fa-spin' : 'fas fa-key'} />{' '}
            {s.key_present ? t('signing_key_rotate', 'Gerar nova chave') : t('signing_key_generate', 'Gerar chave')}
          </button>
        </div>
      </>
    );
  }

  badge(label: string, ok: boolean) {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 10px',
          borderRadius: '4px',
          fontSize: '13px',
          fontWeight: 600,
          background: ok ? 'rgba(40, 167, 69, 0.12)' : 'rgba(220, 53, 69, 0.12)',
          color: ok ? '#1e7e34' : '#b02a37',
        }}
      >
        <i className={'fas fa-' + (ok ? 'check' : 'times')} />
        {label}
        {' - '}
        {ok ? t('signing_key_present', 'presente') : t('signing_key_absent', 'ausente')}
      </span>
    );
  }

  onGenerate() {
    if (this.generating) return;

    if (this.status && this.status.key_present) {
      app.modal.show(ConfirmModal as any, {
        title: t('signing_key_rotate_confirm_title', 'Gerar uma chave nova?'),
        message: t(
          'signing_key_rotate_confirm',
          'Já existe uma `marketplace_key`. Se você colar um valor diferente em config.php, o par Ed25519 atual fica ilegível e um novo é gerado - a chave pública já distribuída aos clientes deixa de validar. Só prossiga se for realmente rotacionar.'
        ),
        confirmLabel: t('signing_key_rotate', 'Gerar nova chave'),
        danger: true,
        onConfirm: () => this.runGenerate(),
      });
      return;
    }

    this.runGenerate();
  }

  async runGenerate() {
    this.generating = true;
    m.redraw();
    try {
      const r = await api('POST', '/marketplace/admin/signing-key');
      const d = (r && r.data) || {};
      if (d.key) {
        app.modal.show(SigningKeyRevealModal as any, {
          generatedKey: d.key,
          configKey: d.config_key || 'marketplace_key',
          rotation: !!d.rotation,
        });
      }
    } catch (e) {
      /* api() já loga e alerta erros de rede; 4xx cai aqui sem alarde. */
    } finally {
      this.generating = false;
      m.redraw();
    }
  }
}
