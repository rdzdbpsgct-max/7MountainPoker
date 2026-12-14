import { defaultConfig, defaultPlayers, defaultPayoutForPlayerCount, createTable, previewPlayerNames, validatePayoutConfig } from '../src/domain/logic';
import { collectStartErrors } from '../src/domain/startValidation';
import { freshTournament, openingSummary, payoutAfterRosterChange } from '../src/domain/startPlan';
import { t } from '../src/i18n';

function game(size = 4) {
  return { ...defaultConfig(), players: defaultPlayers(size, t) };
}

describe('tournament preparation', () => {
  it('lists duplicates and over-limit names before applying a roster', () => {
    const { names, duplicates } = previewPlayerNames(['Anna', 'ANNA', ...Array.from({ length: 20 }, (_, i) => 'P' + i)].join('\n'));
    expect(duplicates).toEqual(['Anna']);
    expect(names).toHaveLength(21);
  });

  it('checks individual cents and a zero net prize pool', () => {
    const payout = { mode: 'euro' as const, entries: [{ place: 1, value: 0.2 }, { place: 2, value: 0.1 }] };
    expect(validatePayoutConfig(payout, 2, t, 0.30)).toHaveLength(0);
    expect(validatePayoutConfig(payout, 2, t, 0)).toHaveLength(1);
    expect(validatePayoutConfig(payout, 2, t, 0.29)).toHaveLength(1);
  });

  it('never counts a stale locked seat as available', () => {
    const config = game();
    const table = createTable('A', 4);
    table.seats[0]!.locked = true;
    table.seats[0]!.playerId = 'removed';
    expect(openingSummary({ ...config, tables: [table] }).seats).toEqual(3);
  });

  it('keeps individual payouts and fees through a rename or a change in headcount', () => {
    const payout = { mode: 'percent' as const, entries: [{ place: 1, value: 80 }, { place: 2, value: 20 }], rakePercent: 5, guarantee: 95 };
    expect(payoutAfterRosterChange(payout, 4, 4)).toBe(payout);
    expect(payoutAfterRosterChange(payout, 4, 5)).toEqual(payout);
  });

  it('honours an explicit choice even when it matches the previous default', () => {
    const payout = { ...defaultPayoutForPlayerCount(4), manualSplit: true };
    expect(payoutAfterRosterChange(payout, 4, 5)).toEqual(payout);
  });

  it('scales default places while preserving the house fee and added money', () => {
    const payout = { ...defaultPayoutForPlayerCount(4), rakePerEntry: 1, addedMoney: 10 };
    expect(payoutAfterRosterChange(payout, 4, 5)).toEqual({ ...defaultPayoutForPlayerCount(5), rakePerEntry: 1, addedMoney: 10 });
    expect(payoutAfterRosterChange(defaultConfig().payout, 0, 2)).toEqual(defaultPayoutForPlayerCount(2));
  });

  it('uses the opening entries for the prize pool, not old rebuys or re-entries', () => {
    const config = game();
    config.players[0]!.rebuys = 5;
    config.players.push({ ...config.players[0]!, id: 'later', originalPlayerId: config.players[0]!.id });
    config.payout = { ...config.payout, rakePercent: 10, addedMoney: 1, guarantee: 42 };
    config.bounty = { enabled: true, type: 'fixed', amount: 2.25 };
    expect(openingSummary(config)).toMatchObject({ count: 4, gross: 40, rake: 4, net: 42, guaranteeTopUp: 5, bounties: 9, collect: 49 });
  });

  it('keeps the complete seating draw and reopens available tables for a fresh round', () => {
    const config = game();
    const tables = [createTable('A', 2), createTable('B', 2)];
    const ids = config.players.map(p => p.id).reverse();
    tables.flatMap(table => table.seats).forEach((seat, i) => { seat.playerId = ids[i]!; });
    expect(freshTournament({ ...config, tables }).tables!.flatMap(table => table.seats.map(s => s.playerId))).toEqual(ids);
    tables[1]!.status = 'dissolved';
    tables[1]!.seats[0]!.playerId = null;
    const updated = freshTournament({ ...config, tables }).tables!;
    expect(updated.every(table => table.status === 'active')).toBe(true);
    expect(new Set(updated.flatMap(table => table.seats.map(s => s.playerId)))).toEqual(new Set(ids));
  });

  it('does not allow a start with an unavailable seat or a duplicate name', () => {
    const config = game();
    const table = createTable('A', 4);
    table.seats[0]!.locked = true;
    expect(collectStartErrors({ ...config, tables: [table] }, t)).toContain(t('app.seatsMissing', { seats: 3, players: 4 }));
    config.players[0]!.name = ' Jo ';
    config.players[2]!.name = 'jo';
    expect(collectStartErrors(config, t)).toContain(t('app.duplicateName', { name: 'jo' }));
  });

  it('requires prizes for mystery bounties but allows sponsored prizes', () => {
    const config = game();
    config.bounty = { enabled: true, type: 'mystery', amount: 0, mysteryPool: [0] };
    expect(collectStartErrors(config, t)).toContain(t('app.mysteryPoolRequired'));
    config.bounty.mysteryPool = [5];
    expect(collectStartErrors(config, t)).toHaveLength(0);
  });

  it('keeps assigned locked seats during a partial redraw', () => {
    const config = game();
    const table = createTable('A', 4);
    table.seats[0]!.locked = true;
    table.seats[0]!.playerId = config.players[2]!.id;
    const seated = freshTournament({ ...config, tables: [table] }).tables![0]!.seats;
    expect(seated[0]).toEqual(table.seats[0]);
    expect(new Set(seated.map(s => s.playerId))).toEqual(new Set(config.players.map(p => p.id)));
  });

  it('compares fixed payouts against the net prize pool including guarantees', () => {
    const config = game();
    config.payout = { mode: 'euro', entries: [{ place: 1, value: 39 }], rakePercent: 10 };
    expect(collectStartErrors(config, t)).not.toHaveLength(0);
    config.payout.guarantee = 40;
    expect(collectStartErrors(config, t)).toHaveLength(0);
  });
});
