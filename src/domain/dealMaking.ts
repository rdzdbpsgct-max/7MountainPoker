// ---------------------------------------------------------------------------
// dealMaking.ts — Deal / Chop Calculator
// ---------------------------------------------------------------------------
//
// Three deal-making methods for splitting a prize pool among remaining players.
// Pure functions, no React dependencies.
// ---------------------------------------------------------------------------

import { computeIcmEquity } from './icm';
import { cents, fromCents } from './settlement';
import { computePayouts } from './tournament';
import type { PayoutConfig, Player } from './types';

export interface DealShare {
  playerIndex: number;
  amount: number;
}

export function missingStackNames(players: Player[], stacks: number[]) {
  return players.filter((_, i) => !Number.isFinite(stacks[i]) || !(stacks[i]! > 0)).map(p => p.name);
}

// The lower paid places have already earned their awards. Only the
// remaining prizes can be renegotiated, including for fixed payout plans.
export function dealBudget(payout: PayoutConfig, pool: number, active: number) {
  const prizes = computePayouts(payout, pool);
  const payouts = Array.from({ length: active }, (_, i) => prizes.find(p => p.place === i + 1)?.amount ?? 0);
  const reserved = prizes.filter(p => p.place > active).reduce((sum, p) => sum + cents(p.amount), 0);
  return { payouts, reserved: fromCents(reserved), remaining: fromCents(payouts.reduce((sum, n) => sum + cents(n), 0)) };
}

// Round cumulative entitlements. Their differences always add up to
// the pot, even when it contains fewer cents than there are players.
function divide(weights: number[], pool: number): DealShare[] {
  const total = weights.reduce((sum, n) => sum + n, 0);
  let cumulative = 0;
  let allocated = 0;
  return weights.map((weight, playerIndex) => {
    cumulative += weight;
    const through = total > 0 ? Math.round((cumulative / total) * cents(pool)) : 0;
    const amount = fromCents(through - allocated);
    allocated = through;
    return { playerIndex, amount };
  });
}

/**
 * Even Chop — split the remaining prize pool equally among all players.
 */
export function computeEvenChop(playerCount: number, prizePool: number): DealShare[] {
  if (playerCount <= 0) return [];
  return divide(Array.from({ length: playerCount }, () => 1), prizePool);
}

/**
 * Chip Chop — split proportionally to chip stacks.
 */
export function computeChipChop(stacks: number[], prizePool: number): DealShare[] {
  return divide(stacks.map(n => Math.max(0, n)), prizePool);
}

/**
 * ICM Chop — split based on ICM equity (Malmuth-Harville model).
 * Uses the existing computeIcmEquity engine.
 */
export async function computeIcmChop(
  stacks: number[],
  payouts: number[],
): Promise<DealShare[]> {
  const equities = await computeIcmEquity(stacks, payouts);
  return divide(equities, fromCents(payouts.reduce((sum, n) => sum + cents(n), 0)));
}
