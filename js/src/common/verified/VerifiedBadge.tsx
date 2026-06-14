import app from 'flarum/common/app';
import Component, { ComponentAttrs } from 'flarum/common/Component';
import classList from 'flarum/common/utils/classList';
import extractText from 'flarum/common/utils/extractText';
import type Mithril from 'mithril';
import type User from 'flarum/common/models/User';
import getBadgeSvg, { getBadgeSize } from './getBadgeSvg';
import { resolveTierForUser, getTierColor } from './tiers';
import VerifiedPopover from './VerifiedPopover';

declare const m: any;

export interface VerifiedBadgeAttrs extends ComponentAttrs {
  user: User;
  size?: string;
  className?: string;
  plain?: boolean;
}

/**
 * Cópia fiel do VerifiedBadge da extensão ramon/verified, para o marketplace
 * mostrar o MESMO selo de conta verificada (mesmas classes CSS globais, mesma
 * config de admin, mesmo popover). Não renderiza nada se a extensão verified
 * não estiver instalada (user.isVerified ausente).
 */
export default class VerifiedBadge extends Component<VerifiedBadgeAttrs> {
  view(): Mithril.Children {
    const user = this.attrs.user as any;
    if (!user || !user.isVerified || !user.isVerified()) return null;

    const tier = resolveTierForUser(user);

    const showTooltip = app.forum.attribute('ramonVerifiedShowTooltip') !== false && !this.attrs.plain;

    if (showTooltip) {
      return <VerifiedPopover user={this.attrs.user} size={this.attrs.size} />;
    }

    const color = getTierColor(tier);
    const size = this.attrs.size || getBadgeSize();
    const tierClass = tier ? `VerifiedBadge--tier-${tier.id}` : '';
    const className = classList('VerifiedBadge', tierClass, this.attrs.className);

    const tooltip = tier && tier.label ? tier.label : extractText(app.translator.trans('ramon-verified.lib.tooltip'));

    const style: Record<string, string> = { '--verified-size': size };
    if (color) style.color = color;

    // SVG ja sanitizado (allowlist DOMParser em sanitizeSvg), espelhando o backend da verified.
    const badge = m.trust(getBadgeSvg(tier)); // nosemgrep: flarum-v2-m-trust

    return (
      <span className={className} style={style} role="img" aria-label={tooltip} title={tooltip} data-tier={tier ? tier.id : undefined}>
        {badge}
      </span>
    );
  }
}
