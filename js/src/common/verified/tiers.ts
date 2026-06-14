/**
 * Cópia fiel de ramon/verified `common/utils/tiers.ts` para o marketplace
 * renderizar o MESMO badge de conta verificada (mesma config, mesmas regras de
 * resolução de tier). Lê a config compartilhada que a extensão verified já
 * serializa no payload (`ramonVerifiedTiers`) — portanto o selo aqui é idêntico
 * e continua configurável no admin da extensão verified.
 */

import app from 'flarum/common/app';
import type User from 'flarum/common/models/User';

export interface VerifiedTier {
  id: string;
  label: string;
  color: string;
  description: string;
  learnMoreUrl: string;
  autoGroups: number[];
  badgeEnabled: boolean;
  badgeSvg: string;
}

export const DEFAULT_TIER_ID = 'blue';

export const BADGE_SVG_MAX = 8 * 1024;

export function getConfiguredTiers(): VerifiedTier[] {
  try {
    if (typeof app !== 'undefined') {
      if (app.forum && typeof app.forum.attribute === 'function') {
        const v = app.forum.attribute('ramonVerifiedTiers');
        if (Array.isArray(v)) {
          return v.map(normalise).filter(Boolean) as VerifiedTier[];
        }
      }

      const data = (app as unknown as { data?: { settings?: Record<string, unknown> } }).data;
      const raw = data && data.settings && data.settings['ramon-verified.tiers'];
      if (typeof raw === 'string' && raw.trim()) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            return parsed.map(normalise).filter(Boolean) as VerifiedTier[];
          }
        } catch {
          /* config corrompida -> [] */
        }
      }
    }
  } catch {
    /* ignore */
  }

  return [];
}

/**
 * Permite só `<strong>` e `<em>` na descrição do tier; espelha
 * TierConfig::sanitiseDescription do backend. O resto é escapado para ser
 * seguro no m.trust.
 */
export function sanitiseDescription(raw: string): string {
  const text = (raw || '').trim();
  if (!text) return '';

  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  return escaped.replace(/&lt;(\/?)(strong|em)&gt;/gi, '<$1$2>');
}

function normalise(row: unknown): VerifiedTier | null {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;

  const id = String(r.id || '')
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9_-]{1,32}$/.test(id)) return null;

  const label = String(r.label || '').trim();
  if (!label) return null;

  const color = typeof r.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(r.color.trim()) ? r.color.trim() : '';

  const description = typeof r.description === 'string' ? sanitiseDescription(r.description).slice(0, 320) : '';

  let learnMoreUrl = '';
  if (typeof r.learnMoreUrl === 'string') {
    const u = r.learnMoreUrl.trim();
    if (/^https?:\/\//i.test(u)) learnMoreUrl = u.slice(0, 500);
  }

  const autoGroups: number[] = [];
  if (Array.isArray(r.autoGroups)) {
    for (const g of r.autoGroups) {
      const n = parseInt(String(g), 10);
      if (Number.isFinite(n) && n > 0) autoGroups.push(n);
    }
  }

  let badgeEnabled = Boolean(r.badgeEnabled);
  let badgeSvg = '';
  if (badgeEnabled && typeof r.badgeSvg === 'string') {
    const candidate = r.badgeSvg;
    if (candidate && candidate.length <= BADGE_SVG_MAX) {
      badgeSvg = candidate;
    }
  }
  if (!badgeSvg) badgeEnabled = false;

  return { id, label, color, description, learnMoreUrl, autoGroups, badgeEnabled, badgeSvg };
}

export function resolveTierForUser(user: User | null | undefined): VerifiedTier | null {
  if (!user || !(user as any).isVerified || !(user as any).isVerified()) return null;

  const tiers = getConfiguredTiers();
  if (tiers.length === 0) return null;

  if (typeof (user as any).verifiedTier === 'function') {
    const id = (user as any).verifiedTier();
    if (id) {
      const found = tiers.find((t) => t.id === String(id).toLowerCase());
      if (found) return found;
    }
  }

  return tiers.find((t) => t.id === DEFAULT_TIER_ID) || tiers[0];
}

export function getTierColor(tier: VerifiedTier | null): string | null {
  return (tier && tier.color) || null;
}
