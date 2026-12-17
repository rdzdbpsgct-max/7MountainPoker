import type { TournamentResult } from '../src/domain/types';
import { careerDays, careerProfile, careerRecords, eveningRecap, seasonHighlights, validHighlights, type CareerDay } from '../src/domain/logic';
import { setCurrentLanguage, t } from '../src/i18n/translations';

const day = (n: number, ...names: string[]): CareerDay => ({
  id: String(n), date: '2026-03-0' + n,
  participants: names.map((name, i) => ({ name, place: i + 1, payout: i ? 0 : 20 })),
});
const days = [day(4, 'Bo', 'Al'), day(1, ' AL ', 'Bo', 'Cy'), day(3, 'Al', 'Bo'), day(2, 'Cy', 'Bo')];

describe('local careers', () => {
  it('sorts copies, ignores absences and tracks both past and active streaks', () => {
    const { timeline, totals } = careerProfile(days, 'al');
    expect(totals).toMatchObject({ played: 3, wins: 2, bestWins: 2, currentWins: 0,
      currentCashes: 0, bestCashes: 2, biggestWin: 3, mostKOs: 0 });
    expect(timeline.map(row => row.id)).toEqual(['4', '3', '1']);
    expect(days.map(row => row.id)).toEqual(['4', '1', '3', '2']);
  });

  it('orders rivals by appearances and compares only shared finishes', () => {
    const { rivals } = careerProfile(days, 'Al');
    expect(rivals.map(row => row.name)).toEqual(['Bo', 'Cy']);
    expect(rivals[0]).toMatchObject({ ahead: 2, behind: 1, tied: 0, meetings: 3,
      last: { date: '2026-03-04', place: 2, other: 1 } });
    expect(rivals[1]?.meetings).toBe(1);
  });

  it('separates equal finishes from direct eliminations in both directions', () => {
    const a = day(1, 'Al', 'Bo');
    const b = day(2, 'Bo', 'Al');
    const c = day(3, 'Bo', 'Al');
    a.participants[1]!.eliminatedBy = ' AL ';
    b.participants[1]!.eliminatedBy = 'bo';
    c.participants[1]!.place = 1;
    expect(careerProfile([a, b, c], 'Al').rivals[0]).toMatchObject({
      ahead: 1, tied: 1, behind: 1, knockedOut: 1, knockedOutBy: 1,
    });
  });

  it('keeps every tied record holder and omits empty categories', () => {
    const records = careerRecords([day(1, 'Bo', 'Al'), day(2, 'Al', 'Bo')]);
    expect(records.find(r => r.metric === 'wins')).toEqual({ metric: 'wins', value: 1, names: ['Al', 'Bo'] });
    expect(records.some(r => r.metric === 'mostKOs')).toBe(false);
  });

  it('uses the single highest KO count and distinguishes wins from cashes', () => {
    const a = day(1, 'Al', 'Bo');
    const b = day(2, 'Bo', 'Al');
    a.participants[0]!.knockouts = 3;
    b.participants[1]!.knockouts = 2;
    b.participants[1]!.payout = 2;
    expect(careerProfile([b, a], 'Al').totals).toMatchObject({ mostKOs: 3, totalKOs: 5, bestCashes: 2, bestWins: 1 });
  });

  it('does not count the same name twice per round or treat names as dictionary keys', () => {
    const rows = [day(1, '__proto__', 'Al', ' al ', 'constructor')];
    expect(careerProfile(rows, '__proto__').rivals).toHaveLength(2);
    expect(careerRecords(rows).find(r => r.metric === 'played')?.value).toBe(1);
  });

  it('returns no invented records or rivals for missing data', () => {
    expect(careerRecords([])).toEqual([]);
    expect(careerProfile(days, 'absent')).toMatchObject({ timeline: [], rivals: [], totals: { played: 0 } });
  });

  it('keeps separate same-day games in stored order', () => {
    const later = { ...day(1, 'Bo', 'Al'), id: 'later' };
    expect(careerProfile([day(1, 'Al', 'Bo'), later], 'Al').timeline[0]?.id).toBe('later');
  });
});

describe('public views', () => {
  const result: TournamentResult = {
    id: 'private-id', name: 'Friday\nNight', date: '2026-12-01', playerCount: 4, buyIn: 12345, prizePool: 49380,
    bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0,
    addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 3661, levelsPlayed: 4, dealApplied: true,
    players: ['Al', 'Bo', 'Cy', 'Private'].map((name, index) => ({
      name, place: index + 1, payout: index ? 0 : 49380, rebuys: 0, addOn: false, knockouts: index < 2 ? 1 : 0,
      bountyEarned: 0, netBalance: -12345, ledgerId: 'ledger-secret', paidAmount: 98765,
    })),
  };
  afterEach(() => setCurrentLanguage('de'));

  it('provides local game history for a profile without a league', () => {
    expect(careerProfile(careerDays([result]), 'Al').timeline[0]).toMatchObject({ place: 1, field: 4, kos: 1 });
  });

  it('limits the TV payload and represents ties without cash or history', () => {
    const highlights = seasonHighlights([day(1, 'Bo', 'Al'), day(2, 'Al', 'Bo')]);
    expect(highlights).toHaveLength(3);
    expect(highlights[0]).toEqual({ metric: 'wins', name: 'Al', value: 1, others: 1 });
    expect(validHighlights(highlights)).toBe(true);
    expect(highlights.some(r => r.metric === 'bestCashes')).toBe(false);
    expect(seasonHighlights([])).toEqual([]);
  });

  it('rejects invalid TV fields, counts and oversized lists', () => {
    const first = seasonHighlights(days)[0]!;
    for (const bad of [null, {}, [null], Array(4).fill(first), ...[
      { metric: 'typo' }, { metric: 'bestCashes' }, { name: ' ' }, { others: -1 }, { value: 0.1 }, { payout: 15 },
    ].map(patch => [{ ...first, ...patch }])]) expect(validHighlights(bad)).toBe(false);
  });

  it('shares only sporting facts in German including tied leaders', () => {
    setCurrentLanguage('de');
    const text = eveningRecap(result, 'de', t);
    expect(text).toContain('Friday Night');
    expect(text).toContain('4 Spieler · Spielzeit 1:01:01');
    expect(text).toContain('🥇 Al\n🥈 Bo\n🥉 Cy');
    expect(text).toContain('Meiste K. o. (1) · Al, Bo');
    expect(text).toContain('Mit Deal beendet');
    expect(text).not.toMatch(/private|secret|12345|49380|98765|€|EUR/i);
  });

  it('localizes a recap, omitting unused categories and sorting the podium', () => {
    setCurrentLanguage('en');
    const text = eveningRecap({ ...result, dealApplied: false,
      players: result.players.map(p => ({ ...p, knockouts: 0 })).reverse() }, 'en', t);
    expect(text).toContain('4 players · duration 1:01:01');
    expect(text).toContain('🥇 Al\n🥈 Bo\n🥉 Cy');
    expect(text).not.toMatch(/deal|KO|Spieler|Private/);
  });
});


describe('personal record dates', () => {
  it('keeps the first equal best and the day a streak reached its record, skipping absences', () => {
    const first = day(1, 'Bo', 'Al');
    const win = { ...day(2, 'Al', 'Bo'), label: 'First win' };
    const again = day(4, ' AL ', 'Bo');
    first.participants[1]!.knockouts = 2;
    again.participants[0]!.knockouts = 2;
    const profile = careerProfile([again, first, day(5, 'Bo', 'Al'), day(3, 'Cy', 'Bo'), win], 'al');
    expect(profile.bestDays).toMatchObject({
      bestPlace: { id: '2', label: 'First win', date: '2026-03-02' },
      bestWins: { id: '4', date: '2026-03-04' },
      mostKOs: { id: '1' },
    });
    expect(profile.totals.bestWins).toBe(2);
  });

  it('does not assign a win or knockout record to a day with neither', () => {
    const { bestDays } = careerProfile([day(1, 'Bo', 'Al')], 'Al');
    expect(bestDays.bestPlace?.id).toBe('1');
    expect(bestDays.bestWins).toBeUndefined();
    expect(bestDays.mostKOs).toBeUndefined();
  });
});
