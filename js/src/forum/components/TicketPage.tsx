import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import MpSkeleton from './MpSkeleton';
import Button from 'flarum/common/components/Button';
import { correction, generate } from 'lean-qr';
import { api } from '../../common/utils/api';
import { copyValue } from '../../common/utils/clipboard';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

/** Largura mínima do QR em px (o CSS limita a exibição a 320px, sem antialias). */
const QR_WIDTH = 320;

declare const m: any;

/**
 * Página /my/ticket/{id} — visualização do ingresso/asset único do
 * comprador. Mostra:
 *   - Nome do produto + data da compra
 *   - QR code apontando pro magic-link do PDF/asset
 *   - Botão "Abrir/baixar"
 *
 * Auth-required (forum) — se o user não tiver comprado esse OrderItem,
 * o backend retorna 403/404 e a UI mostra mensagem.
 */
export default class TicketPage extends Page {
  ticket: any = null;
  loading = true;
  error: string | null = null;
  qrDataUrl: string | null = null;
  qrLoading = false;
  copied = false;
  // Countdown da expiração do link assinado (default ~6 min). Quando
  // chega em 0, o link mostrado é inválido — auto-regenera.
  secondsLeft = 0;
  private countdownTimer: any = null;
  private autoRefreshTimer: any = null;

  oninit(vnode: any) {
    super.oninit(vnode);
    if (!loginGuard()) {
      this.loading = false;
      return;
    }
    this.load();
  }

  onremove() {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.autoRefreshTimer) clearTimeout(this.autoRefreshTimer);
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.ticket.' + k, vars);
  }

  async load() {
    this.loading = true;
    m.redraw();
    const id = m.route.param('id');
    try {
      const r = await api('GET', `/marketplace/my/tickets/${id}`);
      this.ticket = r.data;
      this.error = null;
      // Gera QR pro download_url
      await this.regenerateQR();
      this.startCountdown();
    } catch (e: any) {
      this.error = e?.response?.error ?? 'load_error';
      this.ticket = null;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  /**
   * Inicia countdown até `expires_at` do link assinado. Quando chega em
   * zero, automaticamente recarrega pra obter novo link/QR (visitante
   * nunca vê QR inválido).
   */
  startCountdown() {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.autoRefreshTimer) clearTimeout(this.autoRefreshTimer);
    if (!this.ticket?.asset?.expires_at) return;

    const tick = () => {
      const exp = Number(this.ticket?.asset?.expires_at) || 0;
      this.secondsLeft = Math.max(0, exp - Math.floor(Date.now() / 1000));
      m.redraw();
      if (this.secondsLeft <= 0) {
        clearInterval(this.countdownTimer);
        // Auto-refresh: pega novo link assinado em vez de ficar mostrando expirado.
        this.load();
      }
    };
    tick();
    this.countdownTimer = setInterval(tick, 1000);
  }

  formatCountdown(): string {
    const m_ = Math.floor(this.secondsLeft / 60);
    const s = this.secondsLeft % 60;
    return m_ + ':' + String(s).padStart(2, '0');
  }

  async regenerateQR() {
    if (!this.ticket?.asset?.download_url) return;
    this.qrLoading = true;
    try {
      const code = generate(this.ticket.asset.download_url, {
        minCorrectionLevel: correction.M,
        maxCorrectionLevel: correction.M,
      });
      this.qrDataUrl = code.toDataURL({
        on: [0x1a, 0x1b, 0x21, 255],
        off: [255, 255, 255, 255],
        pad: 1,
        scale: Math.ceil(QR_WIDTH / (code.size + 2)),
      });
    } catch (e) {
      this.qrDataUrl = null;
    } finally {
      this.qrLoading = false;
      m.redraw();
    }
  }

  async copyLink() {
    if (!this.ticket?.asset?.download_url) return;

    // ClickFix: URL é valor opaco de UMA linha. Recusa (quebra de linha,
    // caractere de controle) e falha de permissão caem no mesmo aviso — em
    // ambos o link continua na tela para cópia manual.
    if (!(await copyValue(this.ticket.asset.download_url))) {
      app.alerts.show({ type: 'warning' }, app.translator.trans('ramon-marketplace.forum.ticket.copy_failed'));
      return;
    }

    this.copied = true;
    m.redraw();
    setTimeout(() => {
      this.copied = false;
      m.redraw();
    }, 1600);
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));

    if (this.loading) {
      return (
        <div className="MarketplacePage">
          <div className="container">
            <MpSkeleton variant="detail" />
          </div>
        </div>
      );
    }

    if (this.error || !this.ticket) {
      return (
        <div className="MarketplacePage">
          <div className="container">
            <div className="MpTicket-emptyAuth">
              <i className="fas fa-exclamation-triangle" />
              <p>
                {this.error === 'asset_not_ready'
                  ? this.t('asset_not_ready') || 'O ingresso ainda está sendo gerado. Tente em alguns segundos.'
                  : this.error === 'permission_denied'
                    ? this.t('not_yours') || 'Esse ingresso não é seu.'
                    : this.t('error_generic') || 'Erro inesperado.'}
              </p>
              <a className="MpBtn MpBtn--primary" href={app.forum.attribute('baseUrl') + '/my/orders'}>
                <i className="fas fa-arrow-left" /> {this.t('back_to_orders') || 'Voltar pros pedidos'}
              </a>
            </div>
          </div>
        </div>
      );
    }

    const t = this.ticket;
    const claimedAt = t.asset.claimed_at ? new Date(t.asset.claimed_at) : null;

    return (
      <div className="MarketplacePage MpTicket">
        <div className="container">
          <div className="MpTicket-card">
            <div className="MpTicket-header">
              <a
                className="MpTicket-backLink"
                href={app.forum.attribute('baseUrl') + '/my/orders/' + t.order_id}
                onclick={(e: MouseEvent) => {
                  e.preventDefault();
                  m.route.set('/my/orders/' + t.order_id);
                }}
              >
                <i className="fas fa-arrow-left" /> {this.t('back_to_order') || 'Voltar ao pedido'} #{t.order_id}
              </a>
              <h1>{t.product_name}</h1>
              <p className="MpTicket-meta">
                <span>
                  <i className="fas fa-receipt" /> {t.order_ref}
                </span>
                {claimedAt && (
                  <span>
                    <i className="fas fa-calendar" /> {claimedAt.toLocaleString()}
                  </span>
                )}
              </p>
            </div>

            <div className="MpTicket-body">
              <div className="MpTicket-qrCol">
                {/* Aviso de TTL ACIMA do QR — economiza espaço vertical
                    e deixa o countdown mais visível antes do scan. */}
                {t.asset.expires_at && (
                  <div className={'MpTicket-expiry ' + (this.secondsLeft <= 60 ? 'is-soon' : '')}>
                    <i className="fas fa-clock" />
                    <div>
                      <strong>
                        {this.secondsLeft > 0
                          ? (this.t('expires_in', { time: this.formatCountdown() }) as any) || `Link válido por ${this.formatCountdown()}`
                          : (this.t('expired') as any) || 'Link expirado - regenerando…'}
                      </strong>
                      <small>
                        {this.t('expiry_hint') ||
                          'Por segurança, o link é regenerado periodicamente - sempre que você abrir esta página, gera um QR novo.'}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="MpTicket-refreshBtn"
                      title={(this.t('refresh') as unknown as string) || 'Gerar novo link'}
                      onclick={() => this.load()}
                    >
                      <i className="fas fa-sync-alt" />
                    </button>
                  </div>
                )}

                <div className="MpTicket-qrWrap">
                  {this.qrLoading ? (
                    <div className="MpTicket-qrLoading">
                      <MpSkeleton variant="detail" />
                    </div>
                  ) : this.qrDataUrl ? (
                    <>
                      <img src={this.qrDataUrl} alt={this.t('qr_alt') as unknown as string} className="MpTicket-qrImg" loading="lazy" />
                      <small className="MpTicket-qrHint">
                        <i className="fas fa-qrcode" />
                        {this.t('qr_hint') || 'Escaneie pra abrir o documento'}
                      </small>
                    </>
                  ) : (
                    <div className="MpTicket-qrFail">
                      <i className="fas fa-exclamation-triangle" />
                      <span>{this.t('qr_fail') || 'Não foi possível gerar o QR'}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="MpTicket-info">
                <div className="MpTicket-fileRow">
                  <i className="fas fa-file" />
                  <div>
                    <strong>{t.asset.filename}</strong>
                    <small>{this.formatSize(t.asset.file_size || 0)}</small>
                  </div>
                </div>

                <div className="MpTicket-actions">
                  <a className="MpBtn MpBtn--info MpBtn--block" href={t.asset.download_url} target="_blank" rel="noopener">
                    <i className="fas fa-download" /> {this.t('download') || 'Baixar documento'}
                  </a>
                  <button type="button" className="MpBtn MpBtn--ghost MpBtn--block" onclick={() => this.copyLink()}>
                    <i className={this.copied ? 'fas fa-check' : 'fas fa-link'} />
                    {this.copied ? this.t('copied') || 'Link copiado' : this.t('copy_link') || 'Copiar link'}
                  </button>
                </div>

                <div className="MpTicket-warning">
                  <i className="fas fa-shield-alt" />
                  <div>
                    <strong>{this.t('warning_title') || 'Mantenha o link em segredo'}</strong>
                    <small>{this.t('warning_hint') || 'Qualquer um com esse link consegue abrir o documento. Não compartilhe publicamente.'}</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
