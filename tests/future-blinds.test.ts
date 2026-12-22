import { createSeason, defaultConfig, editFutureBlinds, localDate } from '../src/domain/logic';
import type { TournamentConfig } from '../src/domain/types';

const config: TournamentConfig = { ...defaultConfig(), anteEnabled: true, anteMode: 'bigBlindAnte', levels: [
  { id: 'a', type: 'level', smallBlind: 25, bigBlind: 50, durationSeconds: 100 },
  { id: 'p', type: 'break', durationSeconds: 200 },
  { id: 'b', type: 'level', smallBlind: 50, bigBlind: 100, durationSeconds: 300 },
  { id: 'c', type: 'level', smallBlind: 100, bigBlind: 200, durationSeconds: 400 },
] };
const edit = { index: 2, smallBlind: 75, bigBlind: 150, ante: 0 };

it('edits only the selected future level and follows big blind ante rules', () => {
  const result = editFutureBlinds(config, 0, edit);
  expect(result.levels?.[2]).toEqual({ ...config.levels[2], smallBlind: 75, bigBlind: 150, ante: 150 });
  for (const i of [0, 1, 3]) expect(result.levels?.[i]).toBe(config.levels[i]);
  expect(config.levels[2]?.bigBlind).toBe(100);
});

it('refuses current or past levels, breaks, bad stacks and descending big blinds', () => {
  for (const index of [0, 1, 2, 4]) expect(editFutureBlinds(config, 2, { ...edit, index }).error).toBeTruthy();
  for (const bigBlind of [NaN, 0, 75, 125.5, 250]) expect(editFutureBlinds(config, 0, { ...edit, bigBlind }).error).toBeTruthy();
  expect(editFutureBlinds(config, 0, { ...edit, smallBlind: 10, bigBlind: 20 }).error).toBe('futureBlinds.order');
});

it('accounts for scheduled chip removals', () => {
  const chips = { ...config.chips, enabled: true, colorUpEnabled: true,
    colorUpSchedule: [{ levelIndex: 1, denomId: config.chips.denominations[0]!.id }] };
  expect(editFutureBlinds({ ...config, chips }, 0, edit).error).toBe('futureBlinds.chips');
});

it('uses the local day at both sides of midnight', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 0, 1, 0, 30));
    expect(createSeason('Winter').startDate).toBe('2026-01-01');
    expect(localDate(new Date(2026, 11, 31, 23, 55))).toBe('2026-12-31');
  } finally { vi.useRealTimers(); }
});
