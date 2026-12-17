import { describe, it, expect } from 'vitest';
import type { Player, TournamentConfig, TournamentResult } from '../src/domain/types';
import {
  computeEvenChop, computeChipChop, computeIcmChop, cents,
  computePrizePool,
  computePrizePoolBreakdown,
  buildTournamentResult,
  defaultConfig,
  remainingMysteryPool,
  parseConfigObject,
  reEnterPlayer,
  canReEntry,
  canReinstate,
} from '../src/domain/logic';
import {
  BANK_ID,
  minimizeTransfers,
  computeSettlement,
  formatSettlementAsText,
  computePlayerDue,
  computePlayerOpen,
  computePaymentSummary,
  togglePlayerPaid,
} from '../src/domain/settlement';

function player(id: string, extra: Partial<Player> = {}): Player {
  return { id, name: id, rebuys: 0, addOn: false, status: 'active', placement: null, eliminatedBy: null, knockouts: 0, ...extra };
}

const eight = () => Array.from({ length: 8 }, (_, i) => player(`P${i + 1}`));

// ---------------------------------------------------------------------------
// Prize pool adjustments
// ---------------------------------------------------------------------------

describe('computePrizePoolBreakdown', () => {
  it('equals the classic pool without adjustments', () => {
    expect(computePrizePool(eight(), 10)).toBe(80);
    expect(computePrizePoolBreakdown(eight(), 10)).toEqual({ gross: 80, rake: 0, addedMoney: 0, guaranteeTopUp: 0, net: 80 });
  });

  it('takes a percentage and a per-entry house fee', () => {
    const b = computePrizePoolBreakdown(eight(), 10, undefined, undefined, false, { rakePercent: 10, rakePerEntry: 1 });
    expect(b.rake).toBe(16); // 8 + 8 × 1
    expect(b.net).toBe(64);
  });

  it('counts rebuys as entries for the per-entry fee', () => {
    const players = eight();
    players[0] = { ...players[0]!, rebuys: 2 };
    const b = computePrizePoolBreakdown(players, 10, 10, undefined, false, { rakePerEntry: 1 });
    expect(b.gross).toBe(100);
    expect(b.rake).toBe(10);
  });

  it('adds money and tops up to the guarantee', () => {
    const b = computePrizePoolBreakdown(eight(), 10, undefined, undefined, false, { addedMoney: 20, guarantee: 150 });
    expect(b.addedMoney).toBe(20);
    expect(b.guaranteeTopUp).toBe(50);
    expect(b.net).toBe(150);
  });

  it('ignores invalid values and caps the rake at the gross pool', () => {
    expect(computePrizePool(eight(), 10, undefined, undefined, false, { rakePercent: -5, addedMoney: Number.NaN })).toBe(80);
    expect(computePrizePool(eight(), 10, undefined, undefined, false, { rakePercent: 50, rakePerEntry: 100 })).toBe(0);
  });

  it('does not top up an empty tournament', () => {
    expect(computePrizePool([], 10, undefined, undefined, false, { guarantee: 500 })).toBe(0);
  });
});

describe('buildTournamentResult with money settings', () => {
  function finishedConfig(extra: Partial<TournamentConfig> = {}): TournamentConfig {
    const base = defaultConfig();
    const players = [
      player('Anna', { status: 'active' }),
      player('Ben', { status: 'eliminated', placement: 2, eliminatedBy: 'Anna' }),
      player('Cem', { status: 'eliminated', placement: 3, eliminatedBy: 'Anna' }),
    ];
    return {
      ...base,
      buyIn: 20,
      players,
      payout: { mode: 'percent', entries: [{ place: 1, value: 100 }] },
      ...extra,
    };
  }

  it('preserves duplicate mystery prizes and entry payments through recovery and settlement', () => {
    const config = finishedConfig({ bounty: { type: 'mystery', amount: 2.5, enabled: true, mysteryPool: [1.5, 1.5, 6] } });
    config.players[0]!.bountyEarned = 7.5;
    config.players[1]!.mysteryBountyAward = 1.5;
    config.players[2]!.mysteryBountyAward = 6;
    const restored = parseConfigObject(JSON.parse(JSON.stringify(config)))!;
    expect(remainingMysteryPool(restored.bounty, restored.players)).toEqual([1.5]);
    expect(computePaymentSummary(restored.players, restored).due).toBe(67.5);
    const r = buildTournamentResult(restored, 0, 0);
    expect(r.players[0]!.bountyEarned).toBe(7.5);
    expect(r.players.map(p => p.totalCost)).toEqual([22.5, 22.5, 22.5]);
    expect(computeSettlement(r).bank).toBe(0);
  });

  it('allows only the latest eliminated entry to return and enforces the limit for the whole person', () => {
    const rebuy = { ...defaultConfig().rebuy, reEntryEnabled: true, maxReEntries: 1 };
    const initial = player('A', { status: 'eliminated' });
    const joined = reEnterPlayer([initial, player('B')], 'A');
    expect(canReinstate(joined[0]!, joined)).toBe(false);
    expect(reEnterPlayer(joined, 'A')).toBe(joined);
    const latest = joined.at(-1)!;
    latest.status = 'eliminated';
    expect(canReinstate(latest, joined)).toBe(true);
    expect(canReEntry(latest, rebuy, joined)).toBe(false);
    expect(canReEntry(joined[0]!, { ...rebuy, maxReEntries: 3 }, joined)).toBe(false);
    expect(canReEntry(latest, { ...rebuy, maxReEntries: 3 }, joined)).toBe(true);
  });

  it('reports the final knockout even if a re-entry finishes in the same position', () => {
    const config = finishedConfig();
    const [anna, ben, cem] = config.players;
    const entries = reEnterPlayer([{ ...anna! }, { ...ben!, status: 'active', placement: null, eliminatedBy: null }, cem!], 'Cem');
    Object.assign(entries[3]!, { status: 'eliminated', placement: 3, eliminatedBy: 'Ben' });
    Object.assign(entries[1]!, { status: 'eliminated', placement: 2, eliminatedBy: 'Anna' });
    const result = buildTournamentResult({ ...config, players: entries }, 0, 0);
    expect(result.players[2]).toMatchObject({ name: 'Cem', entryCount: 2, place: 3, eliminatedBy: 'Ben', totalCost: 40 });
  });

  it('shifts only the intervening finishes on a re-entry', () => {
    const players = [player('A'), player('B'), player('C', { status: 'eliminated', placement: 3 }),
      player('D', { status: 'eliminated', placement: 4 }), player('E', { status: 'eliminated', placement: 5 })];
    const entered = reEnterPlayer(players, 'D');
    expect(entered.find(p => p.id === 'C')?.placement).toBe(4);
    expect(entered.find(p => p.id === 'E')?.placement).toBe(5);
    expect(entered.filter(p => p.status === 'active')).toHaveLength(3);
  });

  it('charges only awarded prizes to the host in a sponsored mystery tournament', () => {
    const config = finishedConfig({ bounty: { type: 'mystery', amount: 0, enabled: true, mysteryPool: [10, 4] } });
    config.players[0]!.bountyEarned = 4;
    config.players[1]!.mysteryBountyAward = 4;
    const result = buildTournamentResult(config, 0, 0);
    expect(computeSettlement(result).bank).toBe(-4);
    expect(remainingMysteryPool(config.bounty, config.players)).toEqual([10]);
  });

  it('stores rake / added money and pays out the net pool', () => {
    const cfg = finishedConfig({ payout: { mode: 'percent', entries: [{ place: 1, value: 100 }], rakePercent: 10, addedMoney: 6 } });
    const r = buildTournamentResult(cfg, 0, 0);
    expect(r.prizePool).toBe(60); // 60 − 6 + 6
    expect(r.rake).toBe(6);
    expect(r.addedMoney).toBe(6);
    expect(r.players[0]!.payout).toBe(60);
  });

  it('includes the bounty fee in each balance so the balances add up', () => {
    const cfg = finishedConfig({ bounty: { enabled: true, amount: 5, type: 'fixed' } });
    const anna = { ...cfg.players[0]!, knockouts: 2 };
    const r = buildTournamentResult({ ...cfg, players: [anna, cfg.players[1]!, cfg.players[2]!] }, 0, 0);
    const total = r.players.reduce((sum, p) => sum + p.netBalance, 0);
    expect(total).toBe(0);
    expect(r.players.find((p) => p.name === 'Ben')!.netBalance).toBe(-25);
  });
});

// ---------------------------------------------------------------------------
// Settle-up
// ---------------------------------------------------------------------------

function result(players: { name: string; payout: number; netBalance: number; bountyEarned?: number }[], extra: Partial<TournamentResult> = {}): TournamentResult {
  return {
    id: 'r1', name: 'Test', date: '2026-12-12T20:00:00Z', playerCount: players.length, buyIn: 20,
    prizePool: players.reduce((s, p) => s + p.payout, 0),
    players: players.map((p, i) => ({ name: p.name, place: i + 1, payout: p.payout, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: p.bountyEarned ?? 0, netBalance: p.netBalance })),
    bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0, addOnEnabled: false, totalAddOns: 0,
    elapsedSeconds: 0, levelsPlayed: 0, ...extra,
  };
}

describe('minimizeTransfers', () => {
  it('needs at most n − 1 transfers and balances to zero', () => {
    const balances = [
      { name: 'A', net: 70 }, { name: 'B', net: 30 }, { name: 'C', net: -20 },
      { name: 'D', net: -20 }, { name: 'E', net: -20 }, { name: 'F', net: -20 }, { name: 'G', net: -20 },
    ];
    const transfers = minimizeTransfers(balances);
    expect(transfers.length).toBeLessThanOrEqual(balances.length - 1);
    const received = new Map<string, number>();
    for (const t of transfers) {
      received.set(t.to, (received.get(t.to) ?? 0) + t.amount);
      received.set(t.from, (received.get(t.from) ?? 0) - t.amount);
    }
    for (const b of balances) expect(received.get(b.name) ?? 0).toBeCloseTo(b.net, 2);
  });

  it('is exact to the cent', () => {
    const t = minimizeTransfers([{ name: 'A', net: 33.34 }, { name: 'B', net: -16.67 }, { name: 'C', net: -16.67 }]);
    expect(t.map((x) => x.amount)).toEqual([16.67, 16.67]);
  });
});

describe('computeSettlement', () => {
  it('direct mode: losers pay winners, no cash box when balances add up', () => {
    const s = computeSettlement(result([
      { name: 'Anna', payout: 60, netBalance: 40 },
      { name: 'Ben', payout: 0, netBalance: -20 },
      { name: 'Cem', payout: 0, netBalance: -20 },
    ]));
    expect(s.bank).toBe(0);
    expect(s.transfers).toEqual([
      { from: 'Ben', to: 'Anna', amount: 20 },
      { from: 'Cem', to: 'Anna', amount: 20 },
    ]);
  });

  it('direct mode: the house fee goes to the cash box', () => {
    const s = computeSettlement(result([
      { name: 'Anna', payout: 54, netBalance: 34 },
      { name: 'Ben', payout: 0, netBalance: -20 },
      { name: 'Cem', payout: 0, netBalance: -20 },
    ], { rake: 6 }));
    expect(s.bank).toBe(6);
    const toBank = s.transfers.filter((t) => t.to === BANK_ID).reduce((sum, t) => sum + t.amount, 0);
    expect(toBank).toBe(6);
  });

  it('cash-box mode: the box pays payouts and bounties', () => {
    const s = computeSettlement(result([
      { name: 'Anna', payout: 60, netBalance: 40, bountyEarned: 10 },
      { name: 'Ben', payout: 0, netBalance: -20 },
    ]), 'cashBox');
    expect(s.transfers).toEqual([{ from: BANK_ID, to: 'Anna', amount: 70 }]);
  });

  it('formats a WhatsApp-friendly text', () => {
    const s = computeSettlement(result([{ name: 'Anna', payout: 40, netBalance: 20 }, { name: 'Ben', payout: 0, netBalance: -20 }]));
    const text = formatSettlementAsText(s, { title: 'Abrechnung', currencySymbol: '€', bankLabel: 'Kasse', noTransfers: '-' });
    expect(text).toContain('Ben → Anna: 20.00 €');
  });
});

// ---------------------------------------------------------------------------
// Payment tracking
// ---------------------------------------------------------------------------

describe('payment tracking', () => {
  const cfg = {
    ...defaultConfig(),
    buyIn: 20,
    rebuy: { ...defaultConfig().rebuy, enabled: true, rebuyCost: 10 },
    addOn: { ...defaultConfig().addOn, enabled: true, cost: 15 },
    bounty: { enabled: true, amount: 5, type: 'fixed' as const },
  };

  it('computes what an entry owes', () => {
    expect(computePlayerDue(player('A', { rebuys: 2, addOn: true }), cfg)).toBe(60);
  });

  it('a rebuy after paying opens a new amount', () => {
    let p = togglePlayerPaid(player('A'), cfg);
    expect(computePlayerOpen(p, cfg)).toBe(0);
    p = { ...p, rebuys: 1 };
    expect(computePlayerOpen(p, cfg)).toBe(10);
    p = togglePlayerPaid(p, cfg);
    expect(computePlayerOpen(p, cfg)).toBe(0);
    p = togglePlayerPaid(p, cfg);
    expect(p.paidAmount).toBe(0);
  });

  it('summarises paid and open amounts', () => {
    const players = [togglePlayerPaid(player('A'), cfg), player('B'), player('C', { rebuys: 1 })];
    expect(computePaymentSummary(players, cfg)).toEqual({ due: 85, paid: 25, open: 60, openCount: 2 });
  });
});

it('allocates every cent for even, chip and ICM deals including pools under one euro', async () => {
  for (const total of [1, 2, 100, 10000, 10001]) {
    const pot = total / 100;
    for (const shares of [computeEvenChop(3, pot), computeChipChop([5, 5, 5], pot), await computeIcmChop([5, 5, 5], [pot])]) {
      expect(shares.every(s => s.amount >= 0)).toBe(true);
      expect(shares.reduce((sum, s) => sum + cents(s.amount), 0)).toBe(total);
    }
  }
});
