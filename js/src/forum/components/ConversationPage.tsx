import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import LinkButton from 'flarum/common/components/LinkButton';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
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
  private timer: any = null;
  private onFocus = () => this.load(true);
  private lastCount = 0;
  private scrollPending = true;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    if (!loginGuard()) return;
    this.load();
    this.timer = setInterval(() => this.load(true), 8000);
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

  async reply() {
    const body = this.draft.trim();
    if (!body || this.sending) return;
    this.sending = true;
    try {
      await api('POST', '/marketplace/my/conversations', { conversation_id: this.id, body });
      this.draft = '';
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
          <div className="MpWishlist-loading">
            <LoadingIndicator />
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
                <textarea
                  className="FormControl"
                  rows={3}
                  value={this.draft}
                  maxlength={5000}
                  placeholder={extractText(this.t('placeholder'))}
                  oninput={(e: any) => (this.draft = e.target.value)}
                />
                <Button className="Button Button--primary" loading={this.sending} disabled={!this.draft.trim()} onclick={() => this.reply()}>
                  {this.t('send')}
                </Button>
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
    return (
      <div className={'MpConversation-msg' + (msg.mine ? ' is-mine' : '')} key={msg.id}>
        <div className="MpConversation-bubble">{maskSensitive(msg.body)}</div>
        {msg.created_at && <span className="MpConversation-time">{humanTime(new Date(msg.created_at))}</span>}
      </div>
    );
  }
}
