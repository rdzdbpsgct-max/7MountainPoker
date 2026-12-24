import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../src/i18n';
import { NightClock } from '../src/components/NightClock';
import { NightSchedule } from '../src/components/NightSchedule';
import { ChipCase } from '../src/components/ChipCase';
import { makeClock, newClock } from '../src/domain/nightClock';
import { getCached, initStorage, setCached } from '../src/domain/storage';

function Timer({ cap = 0 }: { cap?: number }) {
  const [state, onChange] = useState(() => makeClock());
  return <LanguageProvider><NightClock state={state} onChange={onChange} players={['A', 'B']} timedSeconds={cap} /></LanguageProvider>;
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

afterEach(() => { vi.useRealTimers(); });

it('previews the target before applying and aligns the automatic start', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 24, 19, 0));
  render(<Timer />);
  click('Zeitplan & Blinds');
  fireEvent.change(screen.getByLabelText('Automatischer Start um (optional)'), { target: { value: '19:01' } });
  fireEvent.change(screen.getByLabelText('Zieluhrzeit (optional)'), { target: { value: '22:30' } });
  click('Vorschau');
  expect(screen.getByTestId('night-clock')).toHaveTextContent('12:00');
  click('Zeitplan übernehmen');
  expect(screen.getByTestId('night-clock')).toHaveTextContent('01:00');
  act(() => vi.advanceTimersByTime(60000));
  expect(screen.getByTestId('night-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByTestId('night-toggle')).toHaveTextContent('Anhalten');
});

it('allows a new automatic start after cancelling the countdown without clearing time banks', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 24, 19, 0));
  render(<Timer />);
  fireEvent.click(screen.getByText('Entscheidungsuhr & Zeitbank'));
  click('30 Sekunden starten');
  click('+15 s · Noch 60 s');
  click('Frist aufheben');
  click('Zeitplan & Blinds');
  fireEvent.change(screen.getByLabelText('Automatischer Start um (optional)'), { target: { value: '19:01' } });
  click('Vorschau');
  click('Zeitplan übernehmen');
  click('Start absagen');
  click('Zeitplan & Blinds');
  expect(screen.queryByLabelText('Automatischer Start um (optional)')).toBeInTheDocument();
  expect(screen.getByText('+15 s · Noch 45 s')).toBeVisible();
});

it('does not silently move a target to the wrong side of a scheduled midnight start', () => {
  vi.useFakeTimers();
  const now = new Date(2026, 11, 24, 20, 0).getTime();
  vi.setSystemTime(now);
  const state = makeClock();
  state.timer = { ...state.timer, startedAt: now + 3 * 3600000, remainingAtStart: state.timer.remainingSeconds, status: 'running' };
  const onChange = vi.fn();
  render(<LanguageProvider><NightSchedule state={state} now={now} timedSeconds={0} stack={20000}
    onChange={onChange} onClose={() => undefined} /></LanguageProvider>);
  fireEvent.change(screen.getByLabelText('Zieluhrzeit (optional)'), { target: { value: '21:00' } });
  click('Vorschau');
  expect(screen.queryByRole('alert')).toBeNull();
  click('Zeitplan übernehmen');
  expect(onChange.mock.calls[0]![0].targetAt).toBe(new Date(2026, 11, 25, 21, 0).getTime());
});

it('preserves a previously planned fixed break when the host changes the target before starting', () => {
  vi.useFakeTimers();
  const now = new Date(2026, 11, 24, 19, 0).getTime();
  vi.setSystemTime(now);
  const levels = [
    { type: 'level' as const, id: 'one', smallBlind: 1, bigBlind: 2, durationSeconds: 1800 },
    { type: 'break' as const, id: 'meal', durationSeconds: 600 },
    { type: 'level' as const, id: 'two', smallBlind: 2, bigBlind: 4, durationSeconds: 1800 },
  ];
  const state = { ...newClock(levels), mealAt: now + 1800000 };
  const onChange = vi.fn();
  render(<LanguageProvider><NightSchedule state={state} now={now} timedSeconds={0} stack={20000}
    onChange={onChange} onClose={() => undefined} /></LanguageProvider>);
  fireEvent.change(screen.getByLabelText('Zieluhrzeit (optional)'), { target: { value: '21:00' } });
  click('Vorschau');
  click('Zeitplan übernehmen');
  expect(onChange.mock.calls[0]![0]).toMatchObject({
    mealId: 'meal', mealAt: state.mealAt,
    levels: [{ durationSeconds: 1800 }, { durationSeconds: 600 }, { durationSeconds: 4800 }],
  });
});

it('can append a blind level when the current level is the last one', () => {
  const now = Date.now();
  const state = newClock(makeClock().levels.slice(0, 1), now);
  const onChange = vi.fn();
  render(<LanguageProvider><NightSchedule state={state} now={now} timedSeconds={0} stack={20000}
    onChange={onChange} onClose={() => undefined} /></LanguageProvider>);
  fireEvent.click(screen.getByText('Level und Pausen bearbeiten'));
  click('+ Blindstufe');
  click('Vorschau');
  click('Zeitplan übernehmen');
  const updated = onChange.mock.calls[0]![0];
  expect(updated.levels).toHaveLength(2);
  expect(updated.levels[0]).toBe(state.levels[0]);
  expect(updated.timer).toBe(state.timer);
});

it('invalidates an open preview when a timekeeper starts or replaces level one', () => {
  const state = makeClock();
  const onChange = vi.fn();
  const plan = (clock: typeof state) => <LanguageProvider>
    <NightSchedule state={clock} now={Date.now()} timedSeconds={0} stack={20000}
      onChange={onChange} onClose={() => undefined} />
  </LanguageProvider>;
  const page = render(plan(state));
  click('Schnell');
  click('Vorschau');
  const apply = screen.getByRole('button', { name: 'Zeitplan übernehmen' });
  expect(apply).toBeEnabled();
  page.rerender(plan({ ...state, timer: makeClock(true).timer }));
  expect(apply).toBeDisabled();
  page.rerender(plan({ ...state, levels: makeClock().levels }));
  expect(apply).toBeDisabled();
  fireEvent.click(apply);
  expect(onChange).not.toHaveBeenCalled();
});

it('stops at the time limit while allowing independent shot clocks', () => {
  vi.useFakeTimers();
  render(<Timer cap={32} />);
  click('Los');
  fireEvent.click(screen.getByText('Entscheidungsuhr & Zeitbank'));
  click('30 Sekunden starten');
  click('+15 s · Noch 60 s');
  expect(screen.getByText('A · 00:45')).toBeVisible();
  act(() => vi.advanceTimersByTime(32000));
  expect(screen.getByTestId('night-clock')).toHaveTextContent('00:00');
  expect(screen.getByTestId('night-toggle')).toBeDisabled();
});

it('saves an inventory and applies a stack only for the matching roster', async () => {
  await initStorage();
  const apply = vi.fn();
  render(<LanguageProvider><ChipCase players={8} onApply={apply} /></LanguageProvider>);
  click('Koffer speichern');
  await screen.findByText('Koffer gespeichert');
  expect(getCached('chipCases')?.cases[0]?.chips).toHaveLength(5);
  fireEvent.change(screen.getByLabelText('Teilnehmer'), { target: { value: '10' } });
  expect(screen.getByRole('button', { name: '10000 Startchips übernehmen' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Teilnehmer'), { target: { value: '8' } });
  click('10000 Startchips übernehmen');
  expect(apply).toHaveBeenCalledWith(10000, expect.any(Array));
});

it('keeps unsaved manual stack changes while following the round until the first edit', () => {
  const panel = (initialStack: number) => <LanguageProvider>
    <ChipCase players={8} initialStack={initialStack} onApply={() => undefined} />
  </LanguageProvider>;
  const page = render(panel(20000));
  const field = screen.getByLabelText('Startstack');
  page.rerender(panel(15000));
  expect(field).toHaveValue(15000);
  fireEvent.change(field, { target: { value: '17000' } });
  page.rerender(panel(11000));
  expect(field).toHaveValue(17000);
});

it('protects corrupt local cases while still offering the sample calculator', async () => {
  await initStorage();
  const original = getCached('chipCases');
  const corrupt = { cases: [null] } as unknown as typeof original;
  try {
    setCached('chipCases', corrupt);
    render(<LanguageProvider><ChipCase players={8} onApply={() => undefined} /></LanguageProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent(/beschädigt/);
    expect(screen.getByRole('button', { name: 'Koffer speichern' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '10000 Startchips übernehmen' })).toBeEnabled();
    expect(getCached('chipCases')).toBe(corrupt);
  } finally { setCached('chipCases', original); }
});

it('starts a new shot with exactly 30 seconds between two display ticks', () => {
  vi.useFakeTimers();
  render(<Timer />);
  act(() => vi.advanceTimersByTime(800));
  fireEvent.click(screen.getByText('Entscheidungsuhr & Zeitbank'));
  click('30 Sekunden starten');
  expect(screen.queryByText('A · 00:30')).toBeVisible();
  act(() => vi.advanceTimersByTime(30000));
  expect(screen.getByText('30 Sekunden starten')).toBeEnabled();
  expect(screen.getByText('+15 s · Noch 60 s')).toBeDisabled();
});

it('shows validation in English for duplicate chip values', () => {
  localStorage.setItem('poker-timer-language', 'en');
  render(<LanguageProvider><ChipCase players={8} onApply={() => undefined} /></LanguageProvider>);
  fireEvent.change(screen.getByLabelText('Value 1'), { target: { value: '100' } });
  expect(screen.getByRole('alert')).toHaveTextContent('distinct whole values');
  expect(screen.getByRole('button', { name: 'Save case' })).toBeDisabled();
});
