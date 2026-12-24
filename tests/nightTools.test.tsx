import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../src/i18n';
import { NightClock } from '../src/components/NightClock';
import { NightSchedule } from '../src/components/NightSchedule';
import { ChipCase } from '../src/components/ChipCase';
import { makeClock } from '../src/domain/nightClock';
import { getCached, initStorage } from '../src/domain/storage';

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

it('shows validation in English for duplicate chip values', () => {
  localStorage.setItem('poker-timer-language', 'en');
  render(<LanguageProvider><ChipCase players={8} onApply={() => undefined} /></LanguageProvider>);
  fireEvent.change(screen.getByLabelText('Value 1'), { target: { value: '100' } });
  expect(screen.getByRole('alert')).toHaveTextContent('distinct whole values');
  expect(screen.getByRole('button', { name: 'Save case' })).toBeDisabled();
});
