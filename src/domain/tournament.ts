import { calendarDate, moneyDigits, formatResultPlayers } from './format';
import type {
  TournamentConfig,
  BountyConfig,
  TournamentResult,
  TournamentEvent,
  PlayerResult,
  PayoutConfig,
  Player,
  PointSystem,
  LeagueStanding,
  League,
  SidePot,
  PlayerPotInput,
  PotResult,
  SidePotCalculationResult,
  PotWinnerAssignment,
  PlayerPayout,
  SidePotPayoutResult,
} from './types';
import { CURRENCY_SYMBOLS, parseCurrency, type Currency } from './types';
import { progressiveBounties } from './progressiveBounty';
import { generatePlayerId } from './helpers';
import { cents, computeEntryPaymentCents, fromCents } from './settlement';
import { t as moduleT, type Language } from '../i18n/translations';

// ---------------------------------------------------------------------------
// Prize Pool & Payouts
// ---------------------------------------------------------------------------

/** Sum all rebuys across all players. */
export function computeTotalRebuys(players: Player[]): number {
  return players.reduce((sum, p) => sum + p.rebuys, 0);
}

/** Count how many players have taken an add-on. */
export function computeTotalAddOns(players: Player[]): number {
  return players.filter((p) => p.addOn).length;
}

/** Calculate the total prize pool from buy-ins, rebuys, and add-ons. Excludes rebuys when a separate rebuy pot is configured. */
/** Optional house fee / added money / guarantee settings (stored on PayoutConfig). */
export interface PrizePoolAdjustments {
  rakePercent?: number | undefined;
  rakePerEntry?: number | undefined;
  addedMoney?: number | undefined;
  guarantee?: number | undefined;
}

export interface PrizePoolBreakdown {
  /** Sum of all buy-ins, rebuys (unless separate pot) and add-ons */
  gross: number;
  /** House fee (percent + per entry), never more than the gross pool */
  rake: number;
  addedMoney: number;
  /** Amount the host adds so the pool reaches the guarantee */
  guaranteeTopUp: number;
  /** Prize pool that is paid out to the players */
  net: number;
}

function nonNegative(value: number | undefined, max = Number.MAX_SAFE_INTEGER): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(value, max);
}

/** Prize pool with house fee, added money and guarantee broken down. */
export function computePrizePoolBreakdown(
  players: Player[], buyIn: number,
  rebuyCost?: number, addOnCost?: number,
  separateRebuyPot?: boolean,
  adjust?: PrizePoolAdjustments,
): PrizePoolBreakdown {
  const totalRebuys = computeTotalRebuys(players);
  const totalAddOns = computeTotalAddOns(players);
  const rebuyTotal = separateRebuyPot ? 0 : totalRebuys * cents(rebuyCost ?? buyIn);
  const gross = players.length * cents(buyIn) + rebuyTotal + totalAddOns * cents(addOnCost ?? buyIn);

  const entries = players.length + (separateRebuyPot ? 0 : totalRebuys);
  const rakePercent = nonNegative(adjust?.rakePercent, 50);
  const rake = Math.min(gross, Math.round(gross * rakePercent / 100) + entries * cents(nonNegative(adjust?.rakePerEntry)));
  const addedMoney = cents(nonNegative(adjust?.addedMoney));
  const beforeGuarantee = gross - rake + addedMoney;
  const guarantee = cents(nonNegative(adjust?.guarantee));
  const guaranteeTopUp = players.length > 0 ? Math.max(0, guarantee - beforeGuarantee) : 0;
  return {
    gross: fromCents(gross), rake: fromCents(rake), addedMoney: fromCents(addedMoney),
    guaranteeTopUp: fromCents(guaranteeTopUp), net: fromCents(beforeGuarantee + guaranteeTopUp),
  };
}

/** Prize pool paid out to players (after house fee, plus added money / guarantee). */
export function computePrizePool(
  players: Player[], buyIn: number,
  rebuyCost?: number, addOnCost?: number,
  separateRebuyPot?: boolean,
  adjust?: PrizePoolAdjustments,
): number {
  return computePrizePoolBreakdown(players, buyIn, rebuyCost, addOnCost, separateRebuyPot, adjust).net;
}

/** Calculate the separate rebuy pot total (rebuys x cost per rebuy). */
export function computeRebuyPot(players: Player[], rebuyCost: number): number {
  return fromCents(computeTotalRebuys(players) * cents(rebuyCost));
}

/**
 * Compute side pots from a list of all-in stack sizes.
 * Classic side-pot algorithm: sort stacks ascending, each unique stack level
 * creates a pot where only players with at least that many chips are eligible.
 *
 * @param stacks Array of stack sizes for each player in the pot
 * @returns Array of SidePot objects (Main Pot first, then Side Pots)
 */
export function computeSidePots(stacks: number[]): SidePot[] {
  const { pots } = calculateSidePots(stacks.map((invested, i) => ({
    id: String(i), name: '', invested, status: 'all-in',
  })));
  return pots.map(({ amount, eligiblePlayerIds, type, index }) => ({
    amount,
    eligiblePlayers: eligiblePlayerIds.length,
    label: type === 'main' ? 'Main Pot' : type === 'return' ? 'Uncalled bet' : `Side Pot ${index}`,
  }));
}

/**
 * Advanced side-pot calculator with player names, fold status, and warnings.
 *
 * Algorithm:
 * 1. Filter out players with invested <= 0
 * 2. Sort by invested amount ascending
 * 3. For each unique invested level, compute the contribution delta × number
 *    of players who invested at least that amount
 * 4. Eligible players for each pot level: active or all-in players whose
 *    invested amount >= that level (folded players contribute but cannot win)
 *
 * @param players Array of PlayerPotInput
 * @returns SidePotCalculationResult with pots, total, and warnings
 */
export function calculateSidePots(players: PlayerPotInput[]): SidePotCalculationResult {
  const warnings: string[] = [];

  // Validate inputs
  const contributing = players.filter((p) => p.invested > 0);
  const zeroPlayers = players.filter((p) => p.invested <= 0);
  if (zeroPlayers.length > 0) {
    warnings.push(moduleT('sidePot.warnZeroPlayers', { n: zeroPlayers.length }));
  }

  if (contributing.length < 2) {
    if (contributing.length === 1) {
      warnings.push(moduleT('sidePot.warnSinglePlayer'));
    }
    return { pots: [], total: 0, warnings };
  }

  // Sort by invested ascending (stable sort preserves insertion order for equals)
  const sorted = [...contributing].sort((a, b) => a.invested - b.invested);

  // Collect unique invested levels
  const uniqueLevels: number[] = [];
  for (const p of sorted) {
    if (uniqueLevels.length === 0 || uniqueLevels[uniqueLevels.length - 1] !== p.invested) {
      uniqueLevels.push(p.invested);
    }
  }

  const pots: PotResult[] = [];
  let previousLevel = 0;

  for (const currentLevel of uniqueLevels) {
    const contribution = currentLevel - previousLevel;
    previousLevel = currentLevel;
    const contributors = sorted.filter(p => p.invested >= currentLevel);
    const amount = contribution * contributors.length;
    const uncalled = contributors.length === 1;
    const eligible = uncalled ? contributors : contributors.filter(p => p.status !== 'folded');

    // Eligibility only shrinks as the threshold rises. If a folded player
    // drops out, the same players still contest both layers.
    const last = pots[pots.length - 1];
    if (!uncalled && last && last.eligiblePlayerIds.length === eligible.length) {
      last.amount += amount;
      continue;
    }

    pots.push({
      type: uncalled ? 'return' : pots.length === 0 ? 'main' : 'side',
      index: pots.length,
      amount,
      eligiblePlayerIds: eligible.map((p) => p.id),
      eligiblePlayerNames: eligible.map((p) => p.name || p.id),
    });

  }

  const total = pots.reduce((sum, p) => sum + p.amount, 0);

  // Add helpful warnings
  const allEqual = uniqueLevels.length === 1;
  if (allEqual && pots.length === 1) {
    warnings.push(moduleT('sidePot.warnAllEqual'));
  }

  const allFolded = contributing.every((p) => p.status === 'folded');
  if (allFolded) {
    warnings.push(moduleT('sidePot.warnAllFolded'));
  }

  // Check for pots with zero eligible players
  for (const pot of pots) {
    if (pot.eligiblePlayerIds.length === 0) {
      const potLabel = pot.type === 'main' ? moduleT('sidePot.mainPot') : moduleT('sidePot.sidePot', { n: pot.index });
      warnings.push(moduleT('sidePot.warnPotNoEligible', { pot: potLabel }));
    }
  }

  return { pots, total, warnings };
}

/**
 * Resolve pot winners and compute payouts for each player.
 *
 * Rules:
 * - Each pot is awarded to its winner(s)
 * - Split pots divide the amount evenly; odd chips go to the first winner
 *   (standard poker convention: leftmost of dealer, approximated by array order)
 * - A player's net result = total payout − total invested
 *
 * @param players Original player inputs (for invested amounts and names)
 * @param pots Calculated pots from calculateSidePots()
 * @param winners Winner assignments per pot
 * @returns SidePotPayoutResult with per-player payouts and odd chip info
 */
export function resolvePotWinners(
  players: PlayerPotInput[],
  pots: PotResult[],
  winners: PotWinnerAssignment[],
): SidePotPayoutResult {
  // Build a quick lookup: potIndex → winnerIds
  const winnerMap = new Map<number, string[]>();
  for (const w of winners) {
    winnerMap.set(w.potIndex, w.winnerIds);
  }

  // Initialize per-player payout tracking
  const payoutMap = new Map<string, { payout: number; perPot: { potIndex: number; amount: number }[] }>();
  for (const p of players) {
    if (p.invested > 0) {
      payoutMap.set(p.id, { payout: 0, perPot: [] });
    }
  }

  const oddChips: SidePotPayoutResult['oddChips'] = [];

  for (const pot of pots) {
    const potWinners = pot.type === 'return' ? pot.eligiblePlayerIds : winnerMap.get(pot.index);
    if (!potWinners || potWinners.length === 0) continue;

    // Filter to only winners who are actually eligible for this pot
    const validWinners = potWinners.filter((id) => pot.eligiblePlayerIds.includes(id));
    if (validWinners.length === 0) continue;

    if (validWinners.length === 1) {
      // Single winner takes full pot
      const entry = payoutMap.get(validWinners[0]!);
      if (entry) {
        entry.payout += pot.amount;
        entry.perPot.push({ potIndex: pot.index, amount: pot.amount });
      }
    } else {
      // Split pot: divide evenly, odd chip to first winner
      const share = Math.floor(pot.amount / validWinners.length);
      const remainder = pot.amount - share * validWinners.length;

      for (let i = 0; i < validWinners.length; i++) {
        const amount = i === 0 ? share + remainder : share;
        const entry = payoutMap.get(validWinners[i]!);
        if (entry) {
          entry.payout += amount;
          entry.perPot.push({ potIndex: pot.index, amount });
        }
      }

      if (remainder > 0) {
        oddChips.push({
          potIndex: pot.index,
          remainder,
          awardedTo: validWinners[0]!,
        });
      }
    }
  }

  // Build final payouts array
  const payouts: PlayerPayout[] = [];
  for (const p of players) {
    if (p.invested <= 0) continue;
    const entry = payoutMap.get(p.id);
    const payout = entry?.payout ?? 0;
    payouts.push({
      playerId: p.id,
      playerName: p.name || p.id,
      invested: p.invested,
      payout,
      net: payout - p.invested,
      perPot: entry?.perPot ?? [],
    });
  }

  const total = payouts.reduce((sum, p) => sum + p.payout, 0);

  return { payouts, oddChips, total };
}

/** Calculate payout amounts per place from a payout config and prize pool. Supports both percent and fixed modes.
 * In percent mode: rounds each place individually, then normalizes so sum === prizePool (remainder goes to 1st place).
 * In euro mode: clamps total to prizePool to prevent over-payout. */
export function computePayouts(
  payout: PayoutConfig,
  prizePool: number,
): { place: number; amount: number }[] {
  const pool = Math.max(0, cents(prizePool));
  const percent = payout.mode === 'percent';
  const values = payout.entries.map((entry) => percent ? entry.value : cents(entry.value));
  const sum = values.reduce((total, value) => total + value, 0);
  const scale = percent ? 100 : sum;
  const normalize = percent ? Math.abs(sum - 100) < 1 : sum > pool;
  const amounts = values.map((value) =>
    percent || normalize ? Math.round(value * pool / scale) : value,
  );
  if (normalize && amounts.length > 0) {
    // Put the rounding remainder on first place. A tiny pool can require
    // removing excess cents from more than one place to avoid negative prizes.
    let remainder = pool - amounts.reduce((total, amount) => total + amount, 0);
    for (let i = 0; i < amounts.length && remainder !== 0; i++) {
      const adjustment = Math.max(-amounts[i]!, remainder);
      amounts[i]! += adjustment;
      remainder -= adjustment;
    }
  }
  return payout.entries.map(({ place }, i) => ({ place, amount: fromCents(amounts[i]!) }));
}

// ---------------------------------------------------------------------------
// Payout defaults
// ---------------------------------------------------------------------------

/** Return the default payout config: 50/30/20 percent split for 3 places. */
export function defaultPayoutConfig(): PayoutConfig {
  return {
    mode: 'percent',
    entries: [
      { place: 1, value: 50 },
      { place: 2, value: 30 },
      { place: 3, value: 20 },
    ],
  };
}

/** Return a sensible default payout structure scaled to the number of players (1-5 paid places). */
export function defaultPayoutForPlayerCount(playerCount: number): PayoutConfig {
  let entries: { place: number; value: number }[];

  if (playerCount <= 2) {
    entries = [{ place: 1, value: 100 }];
  } else if (playerCount <= 3) {
    entries = [
      { place: 1, value: 65 },
      { place: 2, value: 35 },
    ];
  } else if (playerCount <= 4) {
    entries = [
      { place: 1, value: 60 },
      { place: 2, value: 40 },
    ];
  } else if (playerCount <= 10) {
    entries = [
      { place: 1, value: 50 },
      { place: 2, value: 30 },
      { place: 3, value: 20 },
    ];
  } else if (playerCount <= 15) {
    entries = [
      { place: 1, value: 40 },
      { place: 2, value: 25 },
      { place: 3, value: 20 },
      { place: 4, value: 15 },
    ];
  } else {
    entries = [
      { place: 1, value: 35 },
      { place: 2, value: 25 },
      { place: 3, value: 18 },
      { place: 4, value: 13 },
      { place: 5, value: 9 },
    ];
  }

  return { mode: 'percent', entries };
}

// ---------------------------------------------------------------------------
// Build Tournament Result
// ---------------------------------------------------------------------------

/** One economic result per person, including all of their paid and unpaid entries. */
export function computePlayerResults(
  config: Pick<TournamentConfig, 'players' | 'buyIn' | 'rebuy' | 'addOn' | 'bounty' | 'payout' | 'desk'>,
  prizePool: number,
): PlayerResult[] {
  const payouts = computePayouts(config.payout, prizePool);
  const payoutMap = new Map(payouts.map((p) => [p.place, p.amount]));

  const progressive = progressiveBounties(config.players, config.bounty);
  if (config.bounty.enabled && config.bounty.type === 'progressive' && !progressive) {
    throw new Error('Invalid progressive knockout assignments');
  }
  const oneLeft = progressive && config.players.filter(p => p.status === 'active').length === 1;
  // Group re-entry instances by original player
  const reEntryGroups = new Map<string, typeof config.players>();
  for (const p of config.players) {
    const key = p.originalPlayerId ?? p.id;
    const group = reEntryGroups.get(key) ?? [];
    group.push(p);
    reEntryGroups.set(key, group);
  }

  // Aggregate re-entry groups into single player results
  const nameById = new Map(config.players.map((pl) => [pl.id, pl.name]));
  const aggregated = [...reEntryGroups.values()].map((group) => {
    // Re-entries are appended. Two eliminations can have the same place but
    // different opponents, so use the last entry for a completed run.
    const active = group.find(p => p.status === 'active');
    const bestInstance = active ?? group[group.length - 1]!;
    const isActive = !!active;
    // Active players get sequential places later in the sorted map — use 0 as sentinel
    const bestPlace = isActive ? 0 : (bestInstance.placement ?? 999);
    const entryPayments = group.map(entry => ({
      ...computeEntryPaymentCents(entry, config), ...(config.desk ? { entryId: entry.id } : {}),
    }));
    return {
      name: bestInstance.name,
      ledgerId: bestInstance.originalPlayerId ?? bestInstance.id,
      bestPlace,
      bestChips: bestInstance.chips,
      isActive,
      totalRebuys: group.reduce((sum, p) => sum + p.rebuys, 0),
      eliminatedAt: bestInstance.eliminatedAt,
      addOnCount: computeTotalAddOns(group),
      totalKnockouts: group.reduce((sum, p) => sum + p.knockouts, 0),
      entryPayments,
      totalCost: entryPayments.reduce((sum, entry) => sum + entry.due, 0),
      paid: entryPayments.reduce((sum, entry) => sum + entry.paid, 0),
      totalBountyEarned: group.reduce((sum, p) => {
        if (!progressive) return sum + cents(p.bountyEarned ?? 0);
        const { earnedCents, headCents } = progressive.get(p.id)!;
        // A live league table includes secured winnings only. The winner and
        // each deal participant also keep their own final bounty.
        const keepsHead = (oneLeft && p.status === 'active') || p.dealPayout !== undefined;
        return sum + earnedCents + (keepsHead ? headCents : 0);
      }, 0),
      dealPayout: group.find((p) => p.dealPayout !== undefined)?.dealPayout,
      eliminatedBy: !isActive && bestInstance.eliminatedBy ? nameById.get(bestInstance.eliminatedBy) : undefined,
    };
  });

  const sorted = aggregated.sort((a, b) => {
    if (a.isActive && !b.isActive) return -1;
    if (b.isActive && !a.isActive) return 1;
    if (a.isActive && b.isActive) {
      // Deterministic: sort by chip count desc, then alphabetically by name
      const chipDiff = (b.bestChips ?? 0) - (a.bestChips ?? 0);
      return chipDiff !== 0 ? chipDiff : a.name.localeCompare(b.name);
    }
    return a.bestPlace - b.bestPlace || (b.eliminatedAt ?? 0) - (a.eliminatedAt ?? 0);
  });

  return sorted.map((p, i) => {
    // Re-entry can repeat an elimination place. Only an agreed deal may share a place.
    const place = p.bestPlace === 999 || p.isActive ? i + 1
      : p.dealPayout !== undefined ? p.bestPlace : Math.max(i + 1, p.bestPlace);
    const payout = cents(p.dealPayout ?? payoutMap.get(place) ?? 0);
    // Each survivor keeps their own fixed bounty chip, also after a deal.
    const ownChip = p.isActive || p.dealPayout !== undefined ? 1 : 0;
    const bountyEarned = config.bounty.enabled
      ? (config.bounty.type === 'mystery' || progressive ? p.totalBountyEarned : (p.totalKnockouts + ownChip) * cents(config.bounty.amount))
      : 0;
    return {
      name: p.name,
      place,
      payout: fromCents(payout),
      rebuys: p.totalRebuys,
      addOn: p.addOnCount > 0,
      addOnCount: p.addOnCount,
      entryCount: p.entryPayments.length,
      entryPayments: p.entryPayments,
      ledgerId: config.desk ? p.ledgerId : undefined,
      totalCost: fromCents(p.totalCost),
      paidAmount: fromCents(p.paid),
      knockouts: p.totalKnockouts,
      bountyEarned: fromCents(bountyEarned),
      netBalance: fromCents(payout + bountyEarned - p.totalCost),
      ...(p.eliminatedBy && p.eliminatedBy !== p.name ? { eliminatedBy: p.eliminatedBy } : {}),
    };
  });
}

/** Build a complete TournamentResult from the current config. */
export function buildTournamentResult(
  config: TournamentConfig,
  elapsedSeconds: number,
  levelsPlayed: number,
  events?: TournamentEvent[],
): TournamentResult {
  const breakdown = computePrizePoolBreakdown(
    config.players, config.buyIn,
    config.rebuy.enabled ? config.rebuy.rebuyCost : undefined,
    config.addOn.enabled ? config.addOn.cost : undefined,
    config.rebuy.separatePot,
    config.payout,
  );
  const prizePool = breakdown.net;
  const players = computePlayerResults(config, prizePool);

  return {
    id: config.desk?.tournament ?? crypto.randomUUID(),
    name: config.name,
    date: new Date().toISOString(),
    playerCount: config.players.length,
    buyIn: config.buyIn,
    prizePool,
    players,
    bountyEnabled: config.bounty.enabled,
    bountyAmount: config.bounty.amount,
    ...(config.bounty.enabled ? { bountyType: config.bounty.type } : {}),
    rebuyEnabled: config.rebuy.enabled,
    totalRebuys: computeTotalRebuys(config.players),
    addOnEnabled: config.addOn.enabled,
    totalAddOns: computeTotalAddOns(config.players),
    elapsedSeconds,
    levelsPlayed,
    currency: config.currency,
    leagueId: config.leagueId,
    rebuyCost: config.rebuy.enabled ? config.rebuy.rebuyCost : config.buyIn,
    addOnCost: config.addOn.enabled ? config.addOn.cost : config.buyIn,
    rebuyPot: config.rebuy.separatePot
      ? computeRebuyPot(config.players, config.rebuy.enabled ? config.rebuy.rebuyCost : config.buyIn)
      : undefined,
    events: events ?? [],
    dealApplied: config.players.some((p) => p.dealPayout !== undefined) || events?.some((e) => e.type === 'deal_accepted') || undefined,
    ...(breakdown.rake > 0 ? { rake: breakdown.rake } : {}),
    ...(breakdown.addedMoney > 0 ? { addedMoney: breakdown.addedMoney } : {}),
    ...(breakdown.guaranteeTopUp > 0 ? { guaranteeTopUp: breakdown.guaranteeTopUp } : {}),
    // Store config snapshot for tournament cloning (without players — those are in result.players)
    desk: config.desk ? { ...config.desk, queue: [], hand: undefined } : undefined,
    configSnapshot: {
      ...config,
      desk: undefined,
      players: [], // Players reconstructed from result on clone
    },
  };
}

/**
 * Reconstruct a TournamentConfig from a finished TournamentResult for cloning.
 * Uses the configSnapshot if available, otherwise creates a minimal config from result metadata.
 * Players are created fresh from the result player names.
 */
export function cloneConfigFromResult(result: TournamentResult): TournamentConfig | null {
  if (!result.configSnapshot) return null;
  const players: Player[] = result.players.map((p) => ({
    id: generatePlayerId(),
    name: p.name,
    rebuys: 0,
    addOn: false,
    status: 'active' as const,
    placement: null,
    eliminatedBy: null,
    knockouts: 0,
  }));
  return {
    ...result.configSnapshot,
    players,
    leagueId: undefined, // Don't inherit league linkage
    seriesId: undefined, // Don't inherit series linkage
  };
}

// ---------------------------------------------------------------------------
// Tournament Result -- Text & CSV Export
// ---------------------------------------------------------------------------

const PLACE_EMOJI = ['\u{1F3C6}', '\u{1F948}', '\u{1F949}'];

/** Format a tournament result as a WhatsApp-friendly text string with emoji placements. */
export function formatResultAsText(result: TournamentResult, locale: string = 'de-DE'): string {
  const isEn = locale.startsWith('en');
  const sym = CURRENCY_SYMBOLS[result.currency ?? 'EUR'];
  const lines: string[] = [];
  lines.push(`\u2660\u2665 ${result.name || (isEn ? 'Poker Tournament' : 'Pokerturnier')} \u2666\u2663`);
  lines.push(calendarDate(result.date).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }));
  lines.push('');
  for (const p of result.players) {
    const emoji = PLACE_EMOJI[p.place - 1] ?? `${p.place}.`;
    const payoutStr = p.payout > 0 ? ` \u2192 ${p.payout.toLocaleString(locale, moneyDigits)} ${sym}` : '';
    lines.push(`${emoji} ${p.name}${payoutStr}`);
  }
  lines.push('');
  const attendance = formatResultPlayers(result, (key, params) => moduleT(key, params, isEn ? 'en' : 'de'));
  lines.push(`${isEn ? 'Prize pool' : 'Preispool'}: ${result.prizePool.toLocaleString(locale, moneyDigits)} ${sym} | ${attendance}`);
  if (result.rebuyPot && result.rebuyPot > 0) {
    lines.push(`${isEn ? 'Rebuy pot' : 'Rebuy-Topf'}: ${result.rebuyPot.toLocaleString(locale, moneyDigits)} ${sym}`);
  }
  if (result.totalRebuys > 0) lines.push(`Rebuys: ${result.totalRebuys}`);
  return lines.join('\n');
}

/** Escape a CSV field to prevent formula injection (=, +, -, @, tab, CR) */
export function csvSafe(value: string): string {
  // Wrap in quotes and escape existing quotes
  const escaped = value.replace(/"/g, '""');
  // Prefix with single-quote if field starts with a formula-triggering character
  if (/^\s*[=+\-@\t\r\n]/.test(escaped)) {
    return `"'${escaped}"`;
  }
  return `"${escaped}"`;
}

export function formatResultAsCSV(result: TournamentResult): string {
  const sym = CURRENCY_SYMBOLS[result.currency ?? 'EUR'];
  const header = `Place,Name,Payout (${sym}),Rebuys,AddOn,Knockouts,NetBalance (${sym})`;
  const rows = result.players.map((p) =>
    [p.place, csvSafe(p.name), p.payout.toFixed(2), p.rebuys, p.addOn ? 1 : 0, p.knockouts, p.netBalance.toFixed(2)].join(','),
  );
  return [header, ...rows].join('\n');
}

// ---------------------------------------------------------------------------
// Player Statistics (cross-tournament aggregation)
// ---------------------------------------------------------------------------

export function historyByCurrency(history: TournamentResult[]) {
  const groups = new Map<Currency, TournamentResult[]>();
  for (const result of history) {
    const currency = parseCurrency(result.currency);
    const group = groups.get(currency) ?? [];
    group.push(result);
    groups.set(currency, group);
  }
  return groups;
}

// A saved result already accounts for all entries, add-ons, bounties and deals.
function resultCents(player: PlayerResult) {
  const income = cents(player.payout) + cents(player.bountyEarned ?? 0);
  const net = cents(player.netBalance);
  const cost = player.totalCost === undefined ? income - net : cents(player.totalCost);
  return { income, net, cost };
}

export function computePlayerStats(history: TournamentResult[]): import('./types').PlayerStat[] {
  const map = new Map<string, import('./types').PlayerStat>();

  for (const tournament of history) {
    for (const p of tournament.players) {
      const key = p.name.toLowerCase().trim();
      let stat = map.get(key);
      if (!stat) {
        stat = {
          name: p.name,
          tournaments: 0,
          wins: 0,
          cashes: 0,
          totalPayout: 0,
          totalCost: 0,
          netBalance: 0,
          avgPlace: 0,
          bestPlace: Infinity,
          knockouts: 0,
        };
        map.set(key, stat);
      }
      stat.tournaments++;
      if (p.place === 1) stat.wins++;
      if (p.payout > 0) stat.cashes++;
      const { income, net, cost } = resultCents(p);
      stat.totalPayout += income;
      stat.totalCost += cost;
      stat.netBalance += net;
      stat.avgPlace += p.place;
      if (p.place < stat.bestPlace) stat.bestPlace = p.place;
      stat.knockouts += p.knockouts ?? 0;
    }
  }

  const stats = [...map.values()];
  for (const s of stats) {
    s.totalCost = fromCents(s.totalCost);
    s.totalPayout = fromCents(s.totalPayout);
    s.netBalance = fromCents(s.netBalance);
    s.avgPlace = Math.round((s.avgPlace / s.tournaments) * 10) / 10;
    if (s.bestPlace === Infinity) s.bestPlace = 0;
  }
  stats.sort((a, b) => b.netBalance - a.netBalance);
  return stats;
}

// ---------------------------------------------------------------------------
// Player Trends (per-tournament profit/ROI for trend charts)
// ---------------------------------------------------------------------------

export interface PlayerTrendPoint {
  tournamentId: string;
  date: string;
  profit: number;
  cumulativeProfit: number;
  roi: number;
  cashed: boolean;
}

export function computePlayerTrends(
  history: TournamentResult[],
  playerName: string
): PlayerTrendPoint[] {
  const normalized = playerName.trim().toLowerCase();
  let cumulative = 0;

  return history
    .filter(t => t.players.some(s => s.name.trim().toLowerCase() === normalized))
    .sort((a, b) => calendarDate(a.date).getTime() - calendarDate(b.date).getTime())
    .map(t => {
      const player = t.players.find(s => s.name.trim().toLowerCase() === normalized)!;
      const { net, cost } = resultCents(player);
      cumulative += net;
      return {
        tournamentId: t.id,
        date: t.date,
        profit: fromCents(net),
        cumulativeProfit: fromCents(cumulative),
        roi: cost > 0 ? Math.round((net / cost) * 100) : 0,
        cashed: (player.payout || 0) > 0,
      };
    });
}

// ---------------------------------------------------------------------------
// League Standings
// ---------------------------------------------------------------------------

export function computeLeagueStandings(
  leagueId: string,
  history: TournamentResult[],
  pointSystem: PointSystem,
): LeagueStanding[] {
  const pointMap = new Map(pointSystem.entries.map((e) => [e.place, e.points]));
  const map = new Map<string, LeagueStanding>();

  for (const tournament of history) {
    if (tournament.leagueId !== leagueId) continue;
    for (const p of tournament.players) {
      const key = p.name.toLowerCase().trim();
      let standing = map.get(key);
      if (!standing) {
        standing = {
          name: p.name,
          points: 0,
          tournaments: 0,
          wins: 0,
          cashes: 0,
          avgPlace: 0,
          bestPlace: Infinity,
        };
        map.set(key, standing);
      }
      standing.tournaments++;
      standing.points += pointMap.get(p.place) ?? 0;
      if (p.place === 1) standing.wins++;
      if (p.payout > 0) standing.cashes++;
      standing.avgPlace += p.place;
      if (p.place < standing.bestPlace) standing.bestPlace = p.place;
    }
  }

  const standings = [...map.values()];
  for (const s of standings) {
    s.avgPlace = Math.round((s.avgPlace / s.tournaments) * 10) / 10;
    if (s.bestPlace === Infinity) s.bestPlace = 0;
  }
  standings.sort((a, b) => b.points - a.points || a.avgPlace - b.avgPlace);
  return standings;
}

export function formatLeagueAsText(league: League, standings: LeagueStanding[], language: Language = 'en'): string {
  const lines: string[] = [];
  lines.push(`\u2660 ${league.name}`);
  lines.push('');
  for (let i = 0; i < standings.length; i++) {
    const s = standings[i]!;
    const medal = i === 0 ? '\u{1F3C6}' : i === 1 ? '\u{1F948}' : i === 2 ? '\u{1F949}' : `${i + 1}.`;
    const summary = moduleT('league.standingsText', {
      points: s.points.toLocaleString(language), games: s.tournaments, wins: s.wins,
    }, language);
    lines.push(`${medal} ${s.name} — ${summary}`);
  }
  return lines.join('\n');
}

export function formatLeagueAsCSV(standings: LeagueStanding[]): string {
  const header = 'Rank,Name,Points,Tournaments,Wins,Cashes,AvgPlace,BestPlace';
  const rows = standings.map((s, i) =>
    [i + 1, csvSafe(s.name), s.points, s.tournaments, s.wins, s.cashes, s.avgPlace, s.bestPlace].join(','),
  );
  return [header, ...rows].join('\n');
}

// ---------------------------------------------------------------------------
// Mystery Bounty
// ---------------------------------------------------------------------------

/** Derive available tickets from elimination records, so undo, recovery and a new round need no separate pool mutations. */
export function remainingMysteryPool(bounty: BountyConfig, players: Player[]): number[] {
  const drawn = new Map<number, number>();
  for (const player of players) {
    if (player.status !== 'eliminated' || !player.mysteryBountyAward) continue;
    const value = cents(player.mysteryBountyAward);
    drawn.set(value, (drawn.get(value) ?? 0) + 1);
  }
  return (bounty.mysteryPool ?? []).filter(prize => {
    const value = cents(prize);
    if (value <= 0) return false;
    const count = drawn.get(value) ?? 0;
    if (!count) return true;
    drawn.set(value, count - 1);
    return false;
  });
}

export function drawMysteryBounty(pool: number[]): { amount: number; remainingPool: number[] } {
  if (pool.length === 0) return { amount: 0, remainingPool: [] };
  const idx = Math.floor(Math.random() * pool.length);
  const amount = pool[idx]!;
  const remainingPool = [...pool.slice(0, idx), ...pool.slice(idx + 1)];
  return { amount, remainingPool };
}

// ---------------------------------------------------------------------------
// QR Code Decoding (compact tournament result sharing)
// ---------------------------------------------------------------------------

export function decodeResultFromQR(encoded: string): TournamentResult | null {
  try {
    if (encoded.length > 8192) return null;
    const parts = encoded.split('|');
    if (parts.length < 11) return null;

    const name = parts[0]!;
    const date = parts[1]!;
    const playerCount = Number(parts[2]);
    const buyIn = Number(parts[3]);
    const prizePool = Number(parts[4]);
    const bountyAmount = Number(parts[5]);
    const totalRebuys = Number(parts[6]);
    const totalAddOns = Number(parts[7]);
    const elapsedMinutes = Number(parts[8]);
    const levelsPlayed = Number(parts[9]);
    const playersRaw = parts.slice(10).join('|');

    // Validate all numeric header fields
    if (!name || name.length > 200 || [playerCount, buyIn, prizePool, bountyAmount, totalRebuys, totalAddOns, elapsedMinutes, levelsPlayed].some(isNaN)) return null;

    const players: PlayerResult[] = playersRaw.split(';').filter(Boolean).map(entry => {
      // Split with limit — name may contain ':' so grab known trailing fields from the right
      const parts = entry.split(':');
      // Expect at least 6 parts: name, place, payout, rebuys, addOn, knockouts
      // If name contains ':', it will produce extra parts at the front
      if (parts.length < 6) return null;
      const knockouts = parts.pop()!;
      const addOn = parts.pop()!;
      const rebuys = parts.pop()!;
      const payout = parts.pop()!;
      const place = parts.pop()!;
      const pName = parts.join(':'); // remaining parts = player name (may contain ':')
      const placeNum = Number(place);
      const payoutNum = Number(payout) || 0;
      const rebuyCount = Number(rebuys) || 0;
      const hasAddOn = Number(addOn) === 1;
      const knockoutsNum = Number(knockouts) || 0;
      // Reject player entries with invalid place
      if (!pName || pName.length > 100 || isNaN(placeNum) || placeNum < 1) {
        return null;
      }
      const totalCost = buyIn + rebuyCount * buyIn + (hasAddOn ? buyIn : 0);
      const bountyEarned = 0;
      return {
        name: pName,
        place: placeNum,
        payout: payoutNum,
        rebuys: rebuyCount,
        addOn: hasAddOn,
        knockouts: knockoutsNum,
        bountyEarned,
        netBalance: payoutNum + bountyEarned - totalCost,
      };
    }).filter((p): p is PlayerResult => p !== null);

    if (players.length === 0) return null;

    return {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
      name,
      date: new Date(date).toISOString(),
      playerCount,
      buyIn,
      prizePool,
      players,
      bountyEnabled: bountyAmount > 0,
      bountyAmount,
      rebuyEnabled: totalRebuys > 0,
      totalRebuys,
      addOnEnabled: totalAddOns > 0,
      totalAddOns,
      elapsedSeconds: elapsedMinutes * 60,
      levelsPlayed,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Side Pot — Human-readable formatting
// ---------------------------------------------------------------------------

/**
 * Format side pot results as human-readable text.
 * Uses player names from the PotResult (already embedded) and a currency symbol.
 * Example: "Main pot: €1,500 between Alice, Bob, Charlie. Side pot 1: €500 between Alice, Bob."
 */
export function formatSidePotsAsText(
  pots: PotResult[],
  currencySymbol = '€',
): string {
  if (pots.length === 0) return '';
  return pots.map((pot) => {
    const label = pot.type === 'main' ? 'Main Pot' : `Side Pot ${pot.index}`;
    const amount = `${currencySymbol}${pot.amount.toLocaleString('en')}`;
    const names = pot.eligiblePlayerNames.length > 0
      ? pot.eligiblePlayerNames.join(', ')
      : '—';
    return pot.type === 'return' ? `${amount} returned to ${names}` : `${label}: ${amount} between ${names}`;
  }).join('. ') + '.';
}

// ---------------------------------------------------------------------------
// Hendon Mob CSV Export
// ---------------------------------------------------------------------------

export function formatResultAsHendonMobCSV(result: TournamentResult): string {
  const BOM = '\uFEFF';
  const date = new Date(result.date).toISOString().split('T')[0];
  const eventName = csvSafe(result.name || 'Tournament');
  const header = 'Event,Date,Place,Prize,Entries,Buy-In';
  const rows = result.players.map(p =>
    [
      eventName,
      date,
      p.place,
      p.payout || 0,
      result.playerCount,
      result.buyIn || 0,
    ].join(',')
  );
  return BOM + header + '\n' + rows.join('\n') + '\n';
}
