import type { GameDayParticipant, TournamentResult } from './types';
import type { Language, TranslationKey } from '../i18n/translations';
import { normalizePlayerName } from './helpers';
import { calendarDate, formatElapsedTime } from './format';

type Finish = Pick<GameDayParticipant, 'name' | 'place' | 'knockouts' | 'eliminatedBy' | 'payout'>;
export interface CareerDay {
  id: string;
  date: string;
  label?: string | undefined;
  participants: Finish[];
}

export function careerDays(results: TournamentResult[]): CareerDay[] {
  return results.map(r => ({ id: r.id, date: r.date, label: r.name, participants: r.players }));
}

function emptyTotals(name: string) {
  return { name: name.trim(), played: 0, wins: 0, currentWins: 0, bestWins: 0,
    currentCashes: 0, bestCashes: 0, mostKOs: 0, biggestWin: 0, totalKOs: 0 };
}

type Totals = ReturnType<typeof emptyTotals>;
export const recordMetrics = ['wins', 'bestWins', 'mostKOs', 'bestCashes', 'biggestWin', 'played'] as const;
export type RecordMetric = typeof recordMetrics[number];
export interface LeagueRecord {
  metric: RecordMetric;
  value: number;
  names: string[];
}

function chronological(days: CareerDay[]) {
  // Stable order for multiple rounds saved on the same calendar day.
  return [...days].sort((a, b) => calendarDate(a.date).getTime() - calendarDate(b.date).getTime());
}

function track(row: Totals, p: Finish, field: number) {
  row.played++;
  const win = p.place === 1;
  if (win) {
    row.wins++;
    row.biggestWin = Math.max(row.biggestWin, field);
  }
  row.currentWins = win ? row.currentWins + 1 : 0;
  row.bestWins = Math.max(row.bestWins, row.currentWins);
  row.currentCashes = p.payout > 0 ? row.currentCashes + 1 : 0;
  row.bestCashes = Math.max(row.bestCashes, row.currentCashes);
  row.mostKOs = Math.max(row.mostKOs, p.knockouts ?? 0);
  row.totalKOs += p.knockouts ?? 0;
}

/** One pass over completed days. Streaks count appearances, like the existing badges. */
export function careerRecords(days: CareerDay[]): LeagueRecord[] {
  const people = new Map<string, Totals>();
  for (const day of chronological(days)) {
    const seen = new Set<string>();
    for (const p of day.participants) {
      const key = normalizePlayerName(p.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const row = people.get(key) ?? emptyTotals(p.name);
      track(row, p, day.participants.length);
      people.set(key, row);
    }
  }
  const rows = [...people.values()];
  return recordMetrics.flatMap(metric => {
    const value = rows.reduce((best, row) => Math.max(best, row[metric]), 0);
    if (!value) return [];
    const names = rows.filter(row => row[metric] === value).map(row => row.name).sort((a, b) => a.localeCompare(b));
    return [{ metric, value, names }];
  });
}

export function careerProfile(days: CareerDay[], name: string) {
  const key = normalizePlayerName(name);
  const totals = emptyTotals(name);
  const timeline = [];
  const bestDays: Partial<Record<'bestPlace' | 'bestWins' | 'mostKOs', Pick<CareerDay, 'id' | 'date' | 'label'>>> = {};
  let bestPlace = Infinity;
  const rivals = new Map<string, {
    name: string; ahead: number; behind: number; tied: number; meetings: number;
    knockedOut: number; knockedOutBy: number; last: { date: string; place: number; other: number };
  }>();
  for (const day of chronological(days)) {
    const me = day.participants.find(p => normalizePlayerName(p.name) === key);
    if (!me) continue;
    // Keep the first occurrence of a record. A streak is dated by its last win.
    const reference = { id: day.id, date: day.date, label: day.label };
    if (me.place < bestPlace) {
      bestPlace = me.place;
      bestDays.bestPlace = reference;
    }
    const { bestWins, mostKOs } = totals;
    track(totals, me, day.participants.length);
    if (totals.bestWins > bestWins) bestDays.bestWins = reference;
    if (totals.mostKOs > mostKOs) bestDays.mostKOs = reference;
    timeline.push({ id: day.id, date: day.date, label: day.label, place: me.place,
      field: day.participants.length, kos: me.knockouts ?? 0, cash: me.payout > 0 });
    const seen = new Set([key]);
    for (const p of day.participants) {
      const other = normalizePlayerName(p.name);
      if (!other || seen.has(other)) continue;
      seen.add(other);
      const last = { date: day.date, place: me.place, other: p.place };
      const row = rivals.get(other) ?? { name: p.name.trim(), meetings: 0, ahead: 0, behind: 0, tied: 0,
        knockedOut: 0, knockedOutBy: 0, last };
      row.meetings++;
      row.last = last;
      if (me.place === p.place) row.tied++;
      else if (me.place < p.place) row.ahead++;
      else row.behind++;
      if (p.eliminatedBy && normalizePlayerName(p.eliminatedBy) === key) row.knockedOut++;
      if (me.eliminatedBy && normalizePlayerName(me.eliminatedBy) === other) row.knockedOutBy++;
      rivals.set(other, row);
    }
  }
  return { totals, bestDays, timeline: timeline.reverse(), rivals: [...rivals.values()].sort((a, b) =>
    b.meetings - a.meetings || a.name.localeCompare(b.name)) };
}

// Limit names and fields at the sender, even for a tie across the entire league.
export function seasonHighlights(days: CareerDay[]) {
  return careerRecords(days).filter(r => r.metric !== 'bestCashes').slice(0, 3).map(({ metric, value, names }) =>
    ({ metric, value, name: names[0]!, others: names.length - 1 }));
}
export type SeasonHighlight = ReturnType<typeof seasonHighlights>[number];

export function validHighlights(value: unknown): value is SeasonHighlight[] {
  return Array.isArray(value) && value.length <= 3 && value.every(row =>
    row && typeof row === 'object' && !Array.isArray(row) &&
    Object.keys(row).every(k => ['metric', 'value', 'name', 'others'].includes(k)) &&
    row.metric !== 'bestCashes' && recordMetrics.includes(row.metric) && typeof row.name === 'string' && row.name.trim() &&
    Number.isSafeInteger(row.value) && row.value > 0 && Number.isSafeInteger(row.others) && row.others >= 0);
}

// A deliberately narrow public view. Never serialize the result, ledger or event log.
export function eveningRecap(result: TournamentResult, language: Language,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string) {
  const clean = (s: string) => s.replace(/[\r\n\t]+/g, ' ').trim();
  const podium = [...result.players].filter(p => p.place >= 1 && p.place <= 3).sort((a, b) => a.place - b.place);
  const kos = result.players.reduce((best, p) => Math.max(best, p.knockouts ?? 0), 0);
  const date = calendarDate(result.date).toLocaleDateString(language);
  const lines = [
    '♠ ' + (clean(result.name) || t('recap.title')) + ' · ' + date,
    t('recap.field', { n: result.playerCount, duration: formatElapsedTime(result.elapsedSeconds) }),
    '',
    ...podium.map(p => ['🥇', '🥈', '🥉'][p.place - 1] + ' ' + clean(p.name)),
  ];
  if (kos) lines.push('', t('recap.knockouts', {
    n: kos, names: result.players.filter(p => p.knockouts === kos).map(p => clean(p.name)).join(', '),
  }));
  if (result.dealApplied) lines.push(t('recap.deal'));
  return lines.join('\n');
}
