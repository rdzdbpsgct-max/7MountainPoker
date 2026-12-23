import { translations, type TranslationKey } from '../src/i18n/translations';
import { faqEntries, filterSections, helpSections, shortcutEntries } from '../src/domain/helpContent';
import { WHATS_NEW } from '../src/domain/whatsNew';
import { breakLabel, calendarDate, chipLabel, chipPresets, formatResultAsCSV, formatResultAsText } from '../src/domain/logic';
import { exportTournamentResultAsPdf } from '../src/domain/pdfExport';
import type { TournamentResult } from '../src/domain/types';

const en = (key: TranslationKey) => translations.en[key];
const de = (key: TranslationKey) => translations.de[key];

it('uses the same placeholders for every translation, including repeated parameters', () => {
  const tokens = (s: string) => (s.match(/\{[\w.]+\}/g) ?? []).sort();
  for (const key of Object.keys(translations.de) as TranslationKey[]) {
    expect(tokens(en(key)), key).toEqual(tokens(de(key)));
  }
});

it('provides both languages for every help entry and release announcement', () => {
  const fields = [
    ...helpSections.flatMap(s => [s.title, s.description, ...s.items.flatMap(i => [i.title, i.body])]),
    ...faqEntries.flatMap(i => [i.question, i.answer]),
    ...shortcutEntries.map(i => i.label),
  ];
  for (const entry of fields) {
    expect(entry.en.trim()).toBeTruthy();
    expect(entry.de.trim()).toBeTruthy();
  }
  expect(new Set(helpSections.map(s => s.id)).size).toBe(helpSections.length);
  for (const { key } of WHATS_NEW.flatMap(r => r.features)) {
    expect(translations.en, key).toHaveProperty([key]);
    expect(translations.de, key).toHaveProperty([key]);
  }
});

it('finds each walkthrough in the chosen language', () => {
  for (const [id, german, english] of [
    ['home-night', 'Heimrunde mit acht', 'home game for eight'],
    ['director-guide', 'Zahlungen buchen', 'Record payments'],
    ['monthly-league', 'Finaltopf berechnen', 'Calculate the fund'],
    ['offline-check', 'Offline-Probe', 'Offline rehearsal'],
  ]) {
    expect(filterSections(helpSections, german, 'de').map(s => s.id)).toContain(id);
    expect(filterSections(helpSections, english, 'en').map(s => s.id)).toContain(id);
  }
});

it('localizes stock colours and breaks while preserving custom names', () => {
  for (const chip of chipPresets.flatMap(p => p.denominations)) {
    const label = chipLabel(chip, 'en');
    expect(chipLabel({ ...chip, label }, 'de')).toBe(chip.label);
  }
  expect(chipLabel({ color: '#ffffff', label: 'Weiß' }, 'en')).toBe('White');
  expect(chipLabel({ color: '#ffffff', label: 'Snow' }, 'de')).toBe('Snow');
  expect(chipLabel({ color: '#111827', label: 'Weiß' }, 'en')).toBe('Weiß');
  expect(breakLabel('Pause', en)).toBe('Break');
  expect(breakLabel('Break', de)).toBe('Pause');
  expect(breakLabel('Dinner', de)).toBe('Dinner');
});

it('distinguishes calendar days from instants', () => {
  expect(calendarDate('2026-03-08')).toEqual(new Date(2026, 2, 8));
  expect(calendarDate('2026-03-08T01:00:00Z').toISOString()).toBe('2026-03-08T01:00:00.000Z');
});

const result: TournamentResult = {
  id: 'friday', name: 'Friday game', date: '2026-03-08T12:00:00Z', currency: 'USD',
  playerCount: 2, buyIn: 10.25, prizePool: 20.50, rebuyPot: 10.25,
  players: [
    { name: 'A', place: 1, payout: 20.5, rebuys: 1, addOn: false, knockouts: 1, bountyEarned: 0, netBalance: 0 },
    { name: 'B', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -10.25 },
  ],
  bountyEnabled: false, bountyAmount: 0, rebuyEnabled: true, totalRebuys: 1,
  addOnEnabled: false, totalAddOns: 0, elapsedSeconds: 100, levelsPlayed: 1,
};

it('formats human-readable results in both languages and keeps CSV machine-readable', () => {
  const calendarDay = { ...result, date: '2026-03-08' };
  expect(formatResultAsText(calendarDay, 'en')).toContain('03/08/2026');
  expect(formatResultAsText(calendarDay, 'de')).toContain('08.03.2026');
  expect(formatResultAsText(result, 'en')).toContain('Rebuy pot: 10.25 $');
  expect(formatResultAsText(result, 'de')).toContain('Rebuy-Topf: 10,25 $');
  expect(formatResultAsCSV(result)).toContain('Payout ($)');
  expect(formatResultAsCSV(result)).toContain(',20.50,');
});

// Exercise the PDF writer and table plugin without saving to disk.
const files = vi.hoisted(() => [] as string[]);
vi.mock('jspdf', async importOriginal => {
  const { jsPDF } = await importOriginal<typeof import('jspdf')>();
  return { jsPDF: class extends jsPDF {
    constructor() {
      super();
      this.save = (() => { files.push(this.output()); return this; }) as typeof this.save;
    }
  } };
});

it('writes the result currency and translated rebuy pot into the actual PDF', async () => {
  await exportTournamentResultAsPdf(result, en, 'en');
  expect(files[0]).toContain('Rebuy Pot: 10.25 $');
  expect(files[0]).toContain('20.50 $');
  await exportTournamentResultAsPdf({ ...result, currency: 'CHF' }, de, 'de');
  expect(files[1]).toContain('Rebuy-Topf: 10,25 CHF');
  expect(files[1]).toContain('20,50 CHF');
});

it('keeps PDF column labels intact and numbers every sheet of a 96-person result', async () => {
  const players = Array.from({ length: 96 }, (_, i) => ({
    ...result.players[i ? 1 : 0]!, place: i + 1, name: 'Seat ' + (i + 1),
  }));
  await exportTournamentResultAsPdf({ ...result, players, playerCount: 96 }, de, 'de');
  const output = files.at(-1)!;
  const pages = output.match(/\/Type \/Page\b/g)!.length;
  expect(pages).toBeGreaterThan(1);
  expect(output.match(/\(Rebuys\)/g)).toHaveLength(pages);
  expect(output.match(/\(Add-On\)/g)).toHaveLength(pages);
  for (let page = 1; page <= pages; page++) expect(output).toContain('(' + page + ' / ' + pages + ')');
  expect(output).toContain('(Seat 96)');
});

it('keeps eight people and nine entries distinct in the PDF and shared text', async () => {
  const reentry = { ...result, playerCount: 9, players: Array.from({ length: 8 }, (_, i) => ({
    ...result.players[i ? 1 : 0]!, name: 'Seat ' + (i + 1), place: i + 1, entryCount: i ? 1 : 2,
  })) };
  await exportTournamentResultAsPdf(reentry, (key, params) => en(key).replace('{n}', String(params?.n)), 'en');
  const bytes = files.at(-1)!;
  expect.soft(bytes.includes('Players: 8')).toBe(true);
  expect.soft(bytes.includes('9 entries')).toBe(true);
  expect.soft(formatResultAsText(reentry, 'en')).toContain('8 Players (9 entries)');
  expect.soft(formatResultAsText(reentry, 'de')).toContain('8 Spieler (9 Einstiege)');
});
