import type { BountyConfig, Player } from './types';
import { cents, fromCents } from './settlement';
import { MAX_SETUP_PLAYERS } from './players';

export function validProgressiveAmount(value: unknown, entries = 0): value is number {
  return typeof value === 'number' && value > 0 && value === fromCents(cents(value)) &&
    Number.isSafeInteger(cents(value) * Math.max(MAX_SETUP_PLAYERS, entries));
}

interface EntryBounty {
  /** Value before this entry was knocked out, or the current bounty if still in. */
  headCents: number;
  /** Already secured by this entry, excluding its own bounty. */
  earnedCents: number;
}

/**
 * Resolve each entry only after all of its KOs. Reinstating an earlier player
 * then corrects even downstream splits, without another mutable money ledger.
 * Entry IDs keep re-entries distinct. Neither timestamps nor places are unique.
 */
export function progressiveBounties(players: Player[], bounty: BountyConfig) {
  if (!bounty.enabled || bounty.type !== 'progressive' || !validProgressiveAmount(bounty.amount, players.length)) return null;
  const entries = new Map<string, EntryBounty>();
  const pending = new Map<string, number>();
  for (const player of players) {
    if (!player.id || entries.has(player.id)) return null;
    entries.set(player.id, { headCents: cents(bounty.amount), earnedCents: 0 });
    const by = player.eliminatedBy;
    if (player.status === 'active' || player.dealPayout !== undefined) {
      if (by !== null || (player.status === 'active' && player.dealPayout !== undefined)) return null;
    } else {
      if (!by) return null;
      pending.set(by, (pending.get(by) ?? 0) + 1);
    }
  }

  const byId = new Map(players.map(p => [p.id, p]));
  const ready = players.filter(p => !pending.has(p.id));
  for (const player of ready) {
    const by = player.eliminatedBy;
    if (!by) continue;
    const winner = entries.get(by);
    if (!winner) return null;
    const head = entries.get(player.id)!.headCents;
    const carried = Math.floor(head / 2);
    winner.headCents += carried;
    winner.earnedCents += head - carried; // the odd cent is secured immediately
    const left = pending.get(by)! - 1;
    pending.set(by, left);
    if (left === 0) ready.push(byId.get(by)!);
  }
  // An unresolved cycle cannot describe a real tournament.
  return ready.length === players.length ? entries : null;
}
