// League achievements: badges and rivalries (nemesis / favourite victim)
// derived from saved game days. Pure functions, no React.

import type { GameDay } from './types';
import { normalizePlayerName } from './league';

export type BadgeId =
  | 'multiWinner'
  | 'winStreak'
  | 'cashStreak'
  | 'podium'
  | 'ironMan'
  | 'bountyHunter'
  | 'bubble'
  | 'comeback';

export interface Badge {
  id: BadgeId;
  icon: string;
  /** Count or streak length behind the badge (for the description) */
  value: number;
}

export interface Rival {
  name: string;
  count: number;
}

export interface PlayerRivalries {
  /** Player who eliminated this player most often */
  nemesis?: Rival | undefined;
  /** Player this player eliminated most often */
  favoriteVictim?: Rival | undefined;
}

const BADGE_ICONS: Record<BadgeId, string> = {
  multiWinner: '🏆',
  winStreak: '🔥',
  cashStreak: '💰',
  podium: '🥉',
  ironMan: '🛡️',
  bountyHunter: '🎯',
  bubble: '🫧',
  comeback: '🚀',
};

/** Display order of badges (most prestigious first) */
const BADGE_ORDER: BadgeId[] = ['multiWinner', 'winStreak', 'cashStreak', 'podium', 'comeback', 'bountyHunter', 'ironMan', 'bubble'];

function sortByDate(gameDays: GameDay[]): GameDay[] {
  return [...gameDays].sort((a, b) => a.date.localeCompare(b.date));
}

function pickTop(counts: Map<string, { name: string; count: number }>): Rival | undefined {
  let best: Rival | undefined;
  for (const entry of counts.values()) {
    if (!best || entry.count > best.count || (entry.count === best.count && entry.name.localeCompare(best.name) < 0)) {
      best = { name: entry.name, count: entry.count };
    }
  }
  return best;
}

/**
 * Nemesis = who knocked this player out most often; favourite victim = whom this
 * player knocked out most often. Needs `eliminatedBy` on game-day participants
 * (recorded for tournaments played with v7.7.0 or later).
 */
export function computeRivalries(playerName: string, gameDays: GameDay[]): PlayerRivalries {
  const key = normalizePlayerName(playerName);
  const nemesis = new Map<string, { name: string; count: number }>();
  const victims = new Map<string, { name: string; count: number }>();
  for (const gd of gameDays) {
    for (const p of gd.participants) {
      if (!p.eliminatedBy) continue;
      const pKey = normalizePlayerName(p.name);
      const byKey = normalizePlayerName(p.eliminatedBy);
      if (pKey === byKey) continue;
      if (pKey === key) {
        const e = nemesis.get(byKey) ?? { name: p.eliminatedBy, count: 0 };
        e.count++;
        nemesis.set(byKey, e);
      } else if (byKey === key) {
        const e = victims.get(pKey) ?? { name: p.name, count: 0 };
        e.count++;
        victims.set(pKey, e);
      }
    }
  }
  const result: PlayerRivalries = {};
  const n = pickTop(nemesis);
  const v = pickTop(victims);
  if (n && n.count >= 2) result.nemesis = n;
  if (v && v.count >= 2) result.favoriteVictim = v;
  return result;
}

/**
 * Badges earned in the given game days (e.g. the active season).
 * Thresholds are deliberately modest so that a monthly home game produces
 * a few badges per season, not dozens.
 */
export function computePlayerBadges(playerName: string, gameDays: GameDay[]): Badge[] {
  const key = normalizePlayerName(playerName);
  const sorted = sortByDate(gameDays);
  let wins = 0;
  let podiums = 0;
  let knockouts = 0;
  let bubbles = 0;
  let attended = 0;
  let winStreak = 0;
  let bestWinStreak = 0;
  let cashStreak = 0;
  let bestCashStreak = 0;
  let comebacks = 0;
  let previousBottomHalf = false;

  for (const gd of sorted) {
    const me = gd.participants.find((p) => normalizePlayerName(p.name) === key);
    if (!me) { previousBottomHalf = false; continue; }
    attended++;
    const field = gd.participants.length;
    if (me.place === 1) {
      wins++;
      winStreak++;
      if (previousBottomHalf) comebacks++;
    } else {
      winStreak = 0;
    }
    bestWinStreak = Math.max(bestWinStreak, winStreak);
    if (me.place <= 3 && field >= 4) podiums++;
    if (me.payout > 0) {
      cashStreak++;
    } else {
      cashStreak = 0;
    }
    bestCashStreak = Math.max(bestCashStreak, cashStreak);
    knockouts += me.knockouts ?? 0;
    // Bubble: first place without payout, in a field where somebody got paid
    const paid = gd.participants.filter((p) => p.payout > 0).length;
    if (paid > 0 && paid < field && me.payout === 0 && me.place === paid + 1) bubbles++;
    previousBottomHalf = field >= 4 && me.place > Math.ceil(field / 2);
  }

  const badges: Badge[] = [];
  const add = (id: BadgeId, value: number) => badges.push({ id, icon: BADGE_ICONS[id], value });
  if (wins >= 3) add('multiWinner', wins);
  if (bestWinStreak >= 2) add('winStreak', bestWinStreak);
  if (bestCashStreak >= 3) add('cashStreak', bestCashStreak);
  if (podiums >= 3) add('podium', podiums);
  if (comebacks >= 1) add('comeback', comebacks);
  if (knockouts >= 10) add('bountyHunter', knockouts);
  if (sorted.length >= 4 && attended === sorted.length) add('ironMan', attended);
  if (bubbles >= 2) add('bubble', bubbles);
  return badges.sort((a, b) => BADGE_ORDER.indexOf(a.id) - BADGE_ORDER.indexOf(b.id));
}
