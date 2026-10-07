import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import LinkButton from 'flarum/common/components/LinkButton';
import extractText from 'flarum/common/utils/extractText';
import humanTime from 'flarum/common/helpers/humanTime';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { maskSensitive } from '../../common/utils/maskSensitive';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type Message = {
  id: number;
  body: string;
  mine: boolean;
  sender_name: string;
  attachment: string | null;
  created_at: string | null;
};

type Thread = {
  id: number;
  role: 'buyer' | 'seller';
  other_name: string;
  seller_id: number;
  messages: Message[];
};

/**
 * Vitrine de uma conversa: historico de mensagens (minhas a direita, do outro
 * a esquerda) + resposta. Tempo real via polling (8s) e refetch ao focar a
 * aba, sem push (mesmo padrao do resto do marketplace).
 */
export default class ConversationPage extends Page {
  loading = true;
  notFound = false;
  thread: Thread | null = null;
  draft = '';
  sending = false;
  attachment: File | null = null;
  attachPreview: string | null = null;
  private inputEl: HTMLTextAreaElement | null = null;
  private timer: any = null;
  private onFocus = () => this.load(true);
  private lastCount = 0;
  private scrollPending = true;

  apiUrl(): string {
    return app.forum && typeof app.forum.attribute === 'function' ? app.forum.attribute('apiUrl') : '/api';
  }

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    if (!loginGuard()) return;
    this.load();
    // Aba em segundo plano não faz poll: cada tick custa um boot do Flarum no
    // servidor, e o listener de foco já recarrega quando o usuário volta.
    this.timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') this.load(true);
    }, 8000);
    window.addEventListener('focus', this.onFocus);
  }

  onremove(vnode: any) {
    super.onremove(vnode);
    if (this.timer) clearInterval(this.timer);
    window.removeEventListener('focus', this.onFocus);
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.messages.' + k, vars);
  }

  get id(): number {
    return parseInt(m.route.param('id') || '0', 10);
  }

  async load(silent = false) {
    if (!silent) {
      this.loading = true;
      m.redraw();
    }
    try {
      const r = await api('GET', '/marketplace/my/conversations/' + this.id);
      this.thread = r.data ?? null;
      if (this.thread) {
        app.setTitle(extractText(this.thread.other_name));
        // Desce pra ultima mensagem no load inicial e quando chega mensagem nova
        // (polling), sem forcar scroll se nada mudou.
        const count = this.thread.messages.length;
        if (count !== this.lastCount) this.scrollPending = true;
        this.lastCount = count;
      }
    } catch (e: any) {
      if (!silent) this.notFound = true;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  pickImage(file: File | null) {
    if (this.attachPreview) URL.revokeObjectURL(this.attachPreview);
    this.attachment = file;
    this.attachPreview = file ? URL.createObjectURL(file) : null;
  }

  clearImage() {
    if (this.attachPreview) URL.revokeObjectURL(this.attachPreview);
    this.attachment = null;
    this.attachPreview = null;
  }

  autogrow(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }

  async reply() {
    const body = this.draft.trim();
    if ((!body && !this.attachment) || this.sending) return;
    this.sending = true;
    m.redraw();
    try {
      if (this.attachment) {
        const fd = new FormData();
        fd.append('conversation_id', String(this.id));
        fd.append('body', body);
        fd.append('image', this.attachment);
        // FormData: não passa pelo wrapper, então desliga aqui o alert padrão
        // do core (que sairia vazio nos nossos 4xx) — ver common/utils/api.ts.
        await app.request({
          method: 'POST',
          url: this.apiUrl() + '/marketplace/my/conversations',
          body: fd,
          serialize: (d: any) => d,
          errorHandler: () => true,
        } as any);
      } else {
        await api('POST', '/marketplace/my/conversations', { conversation_id: this.id, body });
      }
      this.draft = '';
      this.clearImage();
      if (this.inputEl) this.inputEl.style.height = '';
      await this.load(true);
    } catch (e) {
      app.alerts.show({ type: 'error' }, this.t('send_failed'));
    } finally {
      this.sending = false;
      m.redraw();
    }
  }

  view() {
    if (!app.session.user) return renderLoginRequired(app.route('marketplace.shop'));

    return (
      <div className="MpAccount MpConversation">
        {MpNavHelper()}
        {this.loading ? (
          <div className="MpSkel-thread MpSkel-mirror" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div className={'MpSkel-bubble' + (i % 2 ? ' MpSkel-bubble--mine' : '')} key={String(i)}>
                <div className="MpSkel MpSkel--line MpSkel--w-70" />
                <div className="MpSkel MpSkel--line MpSkel--w-40" />
              </div>
            ))}
          </div>
        ) : this.notFound || !this.thread ? (
          <section className="MpAccount-section">
            <p className="MpWishlist-empty">{this.t('not_found')}</p>
            <LinkButton className="Button" href={app.route('marketplace.messages')} icon="fas fa-arrow-left">
              {this.t('back')}
            </LinkButton>
          </section>
        ) : (
          <>
            <header className="MpAccount-header">
              <div className="MpAccount-headerTitle">
                <h1>{this.thread.other_name}</h1>
              </div>
              <LinkButton className="Button" href={app.route('marketplace.messages')} icon="fas fa-arrow-left">
                {this.t('back')}
              </LinkButton>
            </header>
            <section className="MpAccount-section">
              <div className="MpConversation-thread" oncreate={(v: any) => this.maybeScroll(v.dom)} onupdate={(v: any) => this.maybeScroll(v.dom)}>
                {this.thread.messages.map((msg) => this.renderBubble(msg))}
              </div>
              <div className="MpConversation-reply">
                {this.attachPreview && (
                  <div className="MpConversation-attachPreview">
                    <img src={this.attachPreview} alt="" />
                    <button
                      type="button"
                      className="MpConversation-attachRemove"
                      title={extractText(this.t('remove_image'))}
                      onclick={() => {
                        this.clearImage();
                        m.redraw();
                      }}
                    >
                      <i className="fas fa-times" />
                    </button>
                  </div>
                )}
                <div className="MpConversation-composer">
                  <label className="MpConversation-attachBtn" title={extractText(this.t('attach_image'))}>
                    <i className="fas fa-paperclip" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp"
                      className="MpConversation-fileInput"
                      aria-label={extractText(this.t('attach_image'))}
                      onchange={(e: Event) => {
                        const input = e.target as HTMLInputElement;
                        this.pickImage(input.files && input.files[0] ? input.files[0] : null);
                        input.value = '';
                        m.redraw();
                      }}
                    />
                  </label>
                  <textarea
                    className="MpConversation-input"
                    rows={1}
                    value={this.draft}
                    maxlength={5000}
                    placeholder={extractText(this.t('placeholder'))}
                    oncreate={(v: any) => (this.inputEl = v.dom)}
                    oninput={(e: any) => {
                      this.draft = e.target.value;
                      this.autogrow(e.target as HTMLTextAreaElement);
                    }}
                    onkeydown={(e: KeyboardEvent) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        this.reply();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="MpConversation-sendBtn"
                    title={extractText(this.t('send'))}
                    aria-label={extractText(this.t('send'))}
                    disabled={(!this.draft.trim() && !this.attachment) || this.sending}
                    onclick={() => this.reply()}
                  >
                    <i className={this.sending ? 'fas fa-spinner fa-spin' : 'fas fa-paper-plane'} />
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    );
  }

  maybeScroll(dom: HTMLElement) {
    if (!this.scrollPending || !dom) return;
    dom.scrollTop = dom.scrollHeight;
    this.scrollPending = false;
  }

  renderBubble(msg: Message) {
    const imgUrl = msg.attachment ? this.apiUrl() + msg.attachment : null;
    return (
      <div className={'MpConversation-msg' + (msg.mine ? ' is-mine' : '')} key={msg.id}>
        <div className="MpConversation-bubble">
          {imgUrl && (
            <a href={imgUrl} target="_blank" rel="noopener noreferrer" className="MpConversation-imgLink" title={extractText(this.t('view_image'))}>
              <img className="MpConversation-img" src={imgUrl} alt={extractText(this.t('image_alt'))} loading="lazy" />
            </a>
          )}
          {msg.body && <span className="MpConversation-text">{maskSensitive(msg.body)}</span>}
        </div>
        {msg.created_at && <span className="MpConversation-time">{humanTime(new Date(msg.created_at))}</span>}
      </div>
    );
  }
}
