import { useState } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { NumberStepper } from '../src/components/NumberStepper';
import { LanguageProvider } from '../src/i18n';
import {
  createDefaultAlert, createFullBackup, defaultConfig, defaultPlayers, defaultSettings, initStorage,
  loadCheckpoint, loadSettings, parseFullBackup, restartTournament, setCached, shouldFireAlert,
} from '../src/domain/logic';
import { parseSettings, resolveDisplayScreens } from '../src/domain/settings';
import { playBeep } from '../src/domain/sounds';
import { useTimer } from '../src/hooks/useTimer';
import { useVoiceAnnouncements } from '../src/hooks/useVoiceAnnouncements';
import type { Level, Settings } from '../src/domain/types';

vi.mock('../src/domain/sounds', () => ({ initAudio: vi.fn(), playBeep: vi.fn() }));
vi.mock('../src/domain/speech', () => ({ cancelSpeech: vi.fn(), initSpeech: vi.fn(), announceCountdown: vi.fn() }));
vi.mock('../src/domain/audioPlayer', () => ({ initAudioContext: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

it('recovers valid local preferences even when other fields were corrupted', () => {
  const damaged = {
    volume: 35, voiceEnabled: false, soundEnabled: 'yes', autoAdvance: false,
    displayLayout: 'constructor', displayRotationInterval: 0,
    displayBranding: { clubName: '  Seven  ', logoDataUrl: 'https://example.invalid' },
    customAlerts: [{}], audioCategories: { effects: false }, displayScreens: [null],
  } as unknown as Settings;
  setCached('settings', damaged);
  setCached('checkpoint', {
    version: 1, savedAt: new Date().toISOString(), config: defaultConfig(), settings: damaged,
    timer: { currentLevelIndex: 0, remainingSeconds: 100 },
  });
  const expected = {
    ...defaultSettings(), displayScreens: resolveDisplayScreens([]), volume: 35, voiceEnabled: false, autoAdvance: false, displayBranding: { clubName: 'Seven' },
    audioCategories: { voice: true, effects: false, countdown: true, alerts: true },
  };
  expect(loadSettings()).toEqual(expected);
  expect(loadCheckpoint()?.settings).toEqual(expected);
});

it('rejects malformed or out-of-range preferences before replacing either backup scope', async () => {
  await initStorage();
  const config = defaultConfig();
  config.players = defaultPlayers(2);
  const backup = createFullBackup('7.24.0');
  backup.stores.checkpoint = {
    version: 1, config, settings: defaultSettings(), savedAt: new Date().toISOString(),
    timer: { currentLevelIndex: 0, remainingSeconds: 120 },
  };
  expect(parseFullBackup(JSON.stringify(backup))).not.toBeNull();
  const alert = createDefaultAlert('level_start');
  for (const invalid of [
    { volume: 101 }, { callTheClockSeconds: -1 }, { displayRotationInterval: 3 }, { soundEnabled: 'false' },
    { displayLayout: 'constructor' }, { displayScreens: [{ id: 'hidden', enabled: true }] },
    { displayScreens: [{ id: 'stats', enabled: true }, { id: 'stats', enabled: false }] },
    { customAlerts: [alert, alert] }, { customAlerts: [{ ...alert, text: [] }] },
    { customAlerts: [{ ...alert, trigger: 'other' }] }, { audioCategories: { countdown: 0 } },
    { displayBranding: { logoDataUrl: 'https://example.invalid' } }, { keyboardShortcutsEnabled: 'no' },
  ]) {
    for (const target of [backup.stores, backup.stores.checkpoint] as Record<string, unknown>[]) {
      const original = target.settings;
      target.settings = invalid;
      expect(parseFullBackup(JSON.stringify(backup)), JSON.stringify(invalid)).toBeNull();
      target.settings = original;
    }
  }
});

it('preserves partial legacy settings without opting into additional TV slides', () => {
  const settings = parseSettings({ soundEnabled: false, displayScreens: [{ id: 'stats', enabled: true }] }, true);
  expect(settings?.soundEnabled).toBe(false);
  expect(settings?.displayScreens?.filter(screen => screen.enabled)).toEqual([{ id: 'stats', enabled: true }]);
  expect(settings?.callTheClockSeconds).toBe(30);
});

it('uses the editor defaults after switching a trigger without touching the number', () => {
  const alert = createDefaultAlert('level_start');
  const context = { levelIndex: 0, activePlayers: 2, prevActivePlayers: 3, remainingSeconds: 60 };
  expect(shouldFireAlert({ ...alert, trigger: 'player_count' }, 'player_count', context)).toBe(true);
  expect(shouldFireAlert({ ...alert, trigger: 'time_remaining' }, 'time_remaining', context)).toBe(true);
});

it('matches alert numbers to playing levels, including the first one, and mutes custom beeps', () => {
  const config = defaultConfig();
  config.levels = [config.levels[0]!, { id: 'break', type: 'break', durationSeconds: 120 }, ...config.levels.slice(1)];
  const settings = {
    ...defaultSettings(), voiceEnabled: false,
    customAlerts: [0, 1].map(levelIndex => ({ ...createDefaultAlert('level_start'), levelIndex })),
  };
  const { rerender } = renderHook(({ index, enabled, mode }: { index: number; enabled: boolean; mode: 'setup' | 'game' }) =>
    useVoiceAnnouncements({
      mode, config, settings: { ...settings, audioCategories: { voice: true, countdown: true, effects: true, alerts: enabled } },
      timerState: { ...restartTournament(config.levels), currentLevelIndex: index }, language: 'de',
      colorUpMap: new Map(), activePlayerCount: 6, paidPlaces: 2, bubbleActive: false, inTheMoney: false,
      addOnWindowOpen: false, rebuyActive: false, tournamentFinished: false, onLevelChange: vi.fn(), t: key => key,
    }), { initialProps: { index: 0, enabled: true, mode: 'setup' } });
  expect(playBeep).not.toHaveBeenCalled();
  rerender({ index: 0, enabled: true, mode: 'game' });
  expect(playBeep).toHaveBeenCalledTimes(1);
  rerender({ index: 0, enabled: true, mode: 'setup' });
  rerender({ index: 0, enabled: true, mode: 'game' });
  expect(playBeep).toHaveBeenCalledTimes(2);
  rerender({ index: 1, enabled: true, mode: 'game' });
  expect(playBeep).toHaveBeenCalledTimes(2);
  rerender({ index: 2, enabled: true, mode: 'game' });
  expect(playBeep).toHaveBeenCalledTimes(3);
  rerender({ index: 0, enabled: false, mode: 'game' });
  expect(playBeep).toHaveBeenCalledTimes(3);
});

it('does not replace a muted voice countdown with beeps', () => {
  vi.useFakeTimers();
  const levels: Level[] = [{ id: 'one', type: 'level', durationSeconds: 10 }];
  const { result, rerender } = renderHook((countdown: boolean) => useTimer(levels, {
    ...defaultSettings(), audioCategories: { voice: true, effects: true, alerts: true, countdown },
  }), { initialProps: false });
  act(() => result.current.start());
  act(() => vi.advanceTimersByTime(2000));
  expect(playBeep).not.toHaveBeenCalled();
  rerender(true);
  act(() => vi.advanceTimersByTime(1000));
  expect(playBeep).toHaveBeenCalled();
});

it('repeats a held stepper with the latest controlled value and stops on release', () => {
  vi.useFakeTimers();
  function Controlled() {
    const [value, setValue] = useState(30);
    return <NumberStepper value={value} onChange={setValue} min={10} max={300} step={5} />;
  }
  render(<LanguageProvider><Controlled /></LanguageProvider>);
  fireEvent.pointerDown(screen.getByText('+'));
  act(() => vi.advanceTimersByTime(500));
  act(() => vi.advanceTimersByTime(100));
  expect(screen.getByRole('spinbutton')).toHaveValue(45);
  fireEvent.pointerUp(window);
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByRole('spinbutton')).toHaveValue(45);
});
