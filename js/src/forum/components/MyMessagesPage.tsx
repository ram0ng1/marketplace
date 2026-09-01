import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import extractText from 'flarum/common/utils/extractText';
import humanTime from 'flarum/common/helpers/humanTime';
import { MpNavHelper } from './MpNavHelper';
import { api } from '../../common/utils/api';
import { apiPreload } from '../../common/utils/preload';
import { maskSensitive } from '../../common/utils/maskSensitive';
import { loginGuard, renderLoginRequired } from '../utils/loginGuard';

declare const m: any;

type Conversation = {
  id: number;
  role: 'buyer' | 'seller';
  other_name: string;
  seller_id: number;
  last_preview: string;
  last_message_at: string | null;
  unread: number;
};

/**
 * "Minhas mensagens": lista as conversas do usuario nos dois papeis. Com
 * ?seller=ID na URL, abre um compositor para iniciar uma conversa com aquela
 * loja (entrada vinda do botao "Falar com a loja").
 */
export default class MyMessagesPage extends Page {
  loading = true;
  conversations: Conversation[] = [];
  draft = '';
  sending = false;

  oninit(vnode: any) {
    super.oninit(vnode);
    this.bodyClass = 'MarketplacePage App--index MpAccount-body';
    app.setTitle(extractText(this.t('title')));
    if (!loginGuard()) return;
    this.load();
  }

  t(k: string, vars?: any) {
    return app.translator.trans('ramon-marketplace.forum.messages.' + k, vars);
  }

  get sellerParam(): number {
    return parseInt(m.route.param('seller') || '0', 10);
  }

  async load() {
    this.loading = true;
    m.redraw();
    try {
      const r = await apiPreload('conversations', '/marketplace/my/conversations');
      this.conversations = r.data ?? [];
    } catch (e) {
      this.conversations = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async startThread() {
    const body = this.draft.trim();
    if (!body || this.sending) return;
    this.sending = true;
    try {
      const r = await api('POST', '/marketplace/my/conversations', { seller_id: this.sellerParam, body });
      this.draft = '';
      m.route.set(app.route('marketplace.conversation', { id: r.data.conversation_id }));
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
      <div className="MpAccount MpMessages">
        {MpNavHelper()}
        <header className="MpAccount-header">
          <div className="MpAccount-headerTitle">
            <h1>{this.t('title')}</h1>
          </div>
        </header>

        <section className="MpAccount-section">
          {this.sellerParam > 0 && this.renderCompose()}

          {this.loading ? (
            <div className="MpMessages-list MpSkel-mirror" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div className="MpMessages-row" key={String(i)}>
                  <div className="MpMessages-rowIcon">
                    <div className="MpSkel MpSkel--fill" />
                  </div>
                  <div className="MpMessages-rowBody">
                    <div className="MpMessages-rowTop">
                      <div className="MpSkel MpSkel--line MpSkel--tx-md" />
                      <div className="MpSkel MpSkel--line MpSkel--tx-sm MpSkel--pushRight" />
                    </div>
                    <div className="MpSkel MpSkel--line MpSkel--w-70" />
                  </div>
                </div>
              ))}
            </div>
          ) : this.conversations.length === 0 ? (
            <p className="MpWishlist-empty">{this.t('empty')}</p>
          ) : (
            <div className="MpMessages-list">{this.conversations.map((c) => this.renderRow(c))}</div>
          )}
        </section>
      </div>
    );
  }

  renderCompose() {
    return (
      <div className="MpMessages-compose">
        <label>{this.t('new_to_store')}</label>
        <textarea
          className="FormControl"
          rows={3}
          value={this.draft}
          maxlength={5000}
          placeholder={extractText(this.t('placeholder'))}
          oninput={(e: any) => (this.draft = e.target.value)}
          onkeydown={(e: KeyboardEvent) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              this.startThread();
            }
          }}
        />
        <Button className="Button Button--primary" loading={this.sending} disabled={!this.draft.trim()} onclick={() => this.startThread()}>
          {this.t('send')}
        </Button>
      </div>
    );
  }

  renderRow(c: Conversation) {
    return (
      <a
        href={app.route('marketplace.conversation', { id: c.id })}
        config={m.route.link}
        className={'MpMessages-row' + (c.unread > 0 ? ' is-unread' : '')}
        key={c.id}
      >
        <div className="MpMessages-rowIcon">
          <i className={'fas ' + (c.role === 'seller' ? 'fa-user' : 'fa-store')} />
        </div>
        <div className="MpMessages-rowBody">
          <div className="MpMessages-rowTop">
            <strong>{c.other_name}</strong>
            {c.last_message_at && <span className="MpMessages-rowTime">{humanTime(new Date(c.last_message_at))}</span>}
          </div>
          <div className="MpMessages-rowPreview">{maskSensitive(c.last_preview)}</div>
        </div>
        {c.unread > 0 && <span className="MpMessages-badge">{c.unread}</span>}
      </a>
    );
  }
}
