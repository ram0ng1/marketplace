import app from 'flarum/common/app';
import Component, { ComponentAttrs } from 'flarum/common/Component';
import Avatar from 'flarum/common/components/Avatar';
import humanTime from 'flarum/common/utils/humanTime';
import extractText from 'flarum/common/utils/extractText';
import type Mithril from 'mithril';
import type User from 'flarum/common/models/User';
import getBadgeSvg, { getBadgeSize } from './getBadgeSvg';
import { resolveTierForUser, getTierColor, sanitiseDescription } from './tiers';

declare const m: any;

export interface VerifiedPopoverAttrs extends ComponentAttrs {
  user: User;
  size?: string;
}

/**
 * Cópia fiel do VerifiedPopover da extensão ramon/verified — o mesmo cartão
 * rico que abre no hover/focus (via CSS global da verified). Mesma config de
 * tier (label/descrição/learn-more/cor) e mesmas traduções ramon-verified.lib.*.
 */
export default class VerifiedPopover extends Component<VerifiedPopoverAttrs> {
  view(): Mithril.Children {
    const user = this.attrs.user as any;
    if (!user || !user.isVerified || !user.isVerified()) return null;

    const tier = resolveTierForUser(user);
    const color = getTierColor(tier);
    const size = this.attrs.size || getBadgeSize();

    const badgeStyle: Record<string, string> = { '--verified-size': size };
    if (color) badgeStyle.color = color;

    const verifiedAt = user.verifiedAt && user.verifiedAt();
    const ariaLabel = tier && tier.label ? tier.label : extractText(app.translator.trans('ramon-verified.lib.tooltip'));

    const tierDescription = tier && tier.description ? tier.description : null;
    // descricao ja sanitizada (sanitiseDescription, allowlist strong/em).
    let headline: Mithril.Children;
    if (tierDescription) {
      headline = m.trust(sanitiseDescription(tierDescription)); // nosemgrep: flarum-v2-m-trust
    } else {
      headline = app.translator.trans('ramon-verified.lib.popover.headline');
    }

    const learnMoreUrl = tier && tier.learnMoreUrl ? tier.learnMoreUrl : '';

    const tierClass = tier ? `VerifiedBadge--tier-${tier.id}` : '';

    const popoverStyle: Record<string, string> = {};
    if (color) popoverStyle['--tier-color'] = color;

    // SVG ja sanitizado (allowlist DOMParser em sanitizeSvg). Dois vnodes distintos (anchor + header).
    const svg = getBadgeSvg(tier);
    const badgeAnchor = m.trust(svg); // nosemgrep: flarum-v2-m-trust
    const badgeHeader = m.trust(svg); // nosemgrep: flarum-v2-m-trust

    return (
      <span className="VerifiedPopover-anchor" data-tier={tier ? tier.id : undefined} style={popoverStyle}>
        <span className={'VerifiedBadge VerifiedBadge--inAnchor ' + tierClass} style={badgeStyle} role="img" aria-label={ariaLabel} tabIndex={0}>
          {badgeAnchor}
        </span>

        <span className="VerifiedPopover" role="tooltip">
          <span className="VerifiedPopover-arrow" aria-hidden="true" />

          <span className="VerifiedPopover-header">
            <span className="VerifiedPopover-headerIcon">{badgeHeader}</span>
            <span className="VerifiedPopover-headerText">
              {headline}
              {learnMoreUrl && (
                <>
                  {' '}
                  <a
                    className="VerifiedPopover-learnMore"
                    href={learnMoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={color ? { color } : undefined}
                  >
                    {app.translator.trans('ramon-verified.lib.popover.learn_more')}
                  </a>
                </>
              )}
            </span>
          </span>

          <span className="VerifiedPopover-body">
            <span className="VerifiedPopover-user">
              <span className="VerifiedPopover-avatar">
                <Avatar user={this.attrs.user} />
              </span>
              <span className="VerifiedPopover-userText">
                <span className="VerifiedPopover-username">{user.username()}</span>
                <span className="VerifiedPopover-displayName">{user.displayName()}</span>
              </span>
            </span>

            <span className="VerifiedPopover-meta">
              {verifiedAt
                ? app.translator.trans('ramon-verified.lib.popover.verified_on', { date: extractText(humanTime(verifiedAt)) })
                : app.translator.trans('ramon-verified.lib.popover.verified_no_date')}
            </span>
          </span>
        </span>
      </span>
    );
  }
}
