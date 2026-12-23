import { render, screen, fireEvent, act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Level, Settings } from '../src/domain/types';
import { LanguageProvider } from '../src/i18n';
import { ThemeProvider } from '../src/theme';
import { useKeyboardShortcuts, isInteractiveTarget } from '../src/hooks/useKeyboardShortcuts';
import { useTimer } from '../src/hooks/useTimer';
import { SetupTabs } from '../src/components/SetupTabs';
import { SoundTestButton } from '../src/components/SoundTestButton';
import { Controls } from '../src/components/Controls';
import { AppHeader } from '../src/components/AppHeader';
import { SetupTabBasis } from '../src/components/SetupTabBasis';
import { defaultConfig, defaultPlayers } from '../src/domain/logic';

function wrap(ui: ReactNode) {
  return render(<ThemeProvider><LanguageProvider>{ui}</LanguageProvider></ThemeProvider>);
}

const noop = () => {};

it('matches the Standard preset duration to the current roster or the expanded guest count', () => {
  const config = { ...defaultConfig(), players: defaultPlayers(2) };
  const props = { config, setConfig: noop, setQuick: noop, pendingCheckpoint: null, onRestoreCheckpoint: noop,
    onDismissCheckpoint: noop, onSwitchToGame: noop, onConfirm: noop, issues: [], onFix: noop, onOpenBackup: noop };
  const renderBasis = (preset: string | null) => <ThemeProvider><LanguageProvider>
    <SetupTabBasis {...props} quick={{ preset, players: 8 }} />
  </LanguageProvider></ThemeProvider>;
  const { rerender } = render(renderBasis(null));
  expect(screen.getByText(/^~2h 20m · 12/)).toBeInTheDocument();
  rerender(renderBasis('standard'));
  expect(screen.getByText(/^~3h 18m · 12/)).toBeInTheDocument();
});

function handlers() {
  return {
    onToggleStartPause: vi.fn(),
    onNextLevel: vi.fn(),
    onPreviousLevel: vi.fn(),
    onResetLevel: vi.fn(),
    onToggleCleanView: vi.fn(),
    onLastHand: vi.fn(),
    onToggleTVWindow: vi.fn(),
    onHandForHand: vi.fn(),
    onCallTheClock: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
  };
}

// ---------------------------------------------------------------------------
// Keyboard shortcuts (WCAG 2.1.4)
// ---------------------------------------------------------------------------

describe('keyboard shortcut guards', () => {
  afterEach(() => { document.body.replaceChildren(); });

  it('can be switched off — single keys do nothing, Cmd/Ctrl+Z still undoes', () => {
    const h = handlers();
    renderHook(() => useKeyboardShortcuts({ mode: 'game', enabled: false, ...h }));
    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.keyDown(window, { code: 'KeyN' });
    fireEvent.keyDown(window, { code: 'KeyZ', ctrlKey: true });
    expect(h.onToggleStartPause).not.toHaveBeenCalled();
    expect(h.onNextLevel).not.toHaveBeenCalled();
    expect(h.onUndo).toHaveBeenCalledOnce();
  });

  it('Space on a focused button activates the button, not the timer', () => {
    const h = handlers();
    renderHook(() => useKeyboardShortcuts({ mode: 'game', ...h }));
    const btn = document.createElement('button');
    document.body.appendChild(btn);
    fireEvent.keyDown(btn, { code: 'Space' });
    expect(h.onToggleStartPause).not.toHaveBeenCalled();
  });

  it('is inactive while a modal dialog is open', () => {
    const h = handlers();
    renderHook(() => useKeyboardShortcuts({ mode: 'game', ...h }));
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.appendChild(dialog);
    fireEvent.keyDown(window, { code: 'KeyN' });
    fireEvent.keyDown(window, { code: 'KeyZ', ctrlKey: true });
    expect(h.onUndo).not.toHaveBeenCalled();
    expect(h.onNextLevel).not.toHaveBeenCalled();
  });

  it('ignores key repeat (holding N must not skip several levels)', () => {
    const h = handlers();
    renderHook(() => useKeyboardShortcuts({ mode: 'game', ...h }));
    fireEvent.keyDown(window, { code: 'KeyN', repeat: true });
    expect(h.onNextLevel).not.toHaveBeenCalled();
  });

  it('uses the printed undo and redo keys on QWERTZ and ignores held keys', () => {
    const h = handlers();
    renderHook(() => useKeyboardShortcuts({ mode: 'game', ...h }));
    fireEvent.keyDown(window, { code: 'KeyZ', key: 'y', ctrlKey: true });
    expect(h.onUndo).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { code: 'KeyY', key: 'z', ctrlKey: true });
    fireEvent.keyDown(window, { code: 'KeyY', key: 'z', ctrlKey: true, repeat: true });
    fireEvent.keyDown(window, { code: 'KeyY', key: 'Z', shiftKey: true, metaKey: true });
    expect(h.onUndo).toHaveBeenCalledOnce();
    expect(h.onRedo).toHaveBeenCalledOnce();
  });

  it('classifies interactive targets', () => {
    expect(isInteractiveTarget(document.createElement('summary'))).toBe(true);
    const slider = document.createElement('div');
    slider.setAttribute('role', 'slider');
    expect(isInteractiveTarget(slider)).toBe(true);
    expect(isInteractiveTarget(document.createElement('select'))).toBe(true);
    expect(isInteractiveTarget(document.createElement('div'))).toBe(false);
    expect(isInteractiveTarget(null)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// ±1 minute without pausing
// ---------------------------------------------------------------------------

const levels: Level[] = [
  { id: '1', type: 'level', durationSeconds: 600, smallBlind: 25, bigBlind: 50 },
  { id: '2', type: 'level', durationSeconds: 600, smallBlind: 50, bigBlind: 100 },
];
const settings: Settings = {
  soundEnabled: false, voiceEnabled: false, countdownEnabled: false, autoAdvance: false,
  largeDisplay: false, volume: 100, callTheClockSeconds: 60,
};

describe('useTimer.adjustTime', () => {
  it('keeps a running clock running', () => {
    const { result } = renderHook(() => useTimer(levels, settings));
    act(() => { result.current.start(); });
    act(() => { result.current.adjustTime(-60); });
    expect(result.current.timerState.status).toBe('running');
    expect(Math.round(result.current.timerState.remainingSeconds)).toBe(540);
  });

  it('clamps to the level duration and to at least one second', () => {
    const { result } = renderHook(() => useTimer(levels, settings));
    act(() => { result.current.restoreLevel(0, 590); });
    act(() => { result.current.adjustTime(60); });
    expect(result.current.timerState.remainingSeconds).toBe(600);
    act(() => { result.current.adjustTime(-6000); });
    expect(result.current.timerState.remainingSeconds).toBe(1);
  });
});

describe('Controls ±1 minute buttons', () => {
  it('call onAdjustTime with −60 / +60', () => {
    const onAdjustTime = vi.fn();
    wrap(
      <Controls
        timerState={{ currentLevelIndex: 0, remainingSeconds: 300, status: 'paused', startedAt: null, remainingAtStart: null }}
        onToggleStartPause={noop}
        onNext={noop}
        onPrevious={noop}
        onAdjustTime={onAdjustTime}
      />,
    );
    fireEvent.click(screen.getByTestId('time-minus'));
    fireEvent.click(screen.getByTestId('time-plus'));
    expect(onAdjustTime).toHaveBeenNthCalledWith(1, -60);
    expect(onAdjustTime).toHaveBeenNthCalledWith(2, 60);
  });
});

// ---------------------------------------------------------------------------
// Setup tabs, sound test, header menu
// ---------------------------------------------------------------------------

describe('SetupTabs', () => {
  it('labels every tab for screen readers including its status', () => {
    wrap(
      <SetupTabs
        activeTab={0}
        onTabChange={noop}
        tabStatus={{ basis: 'complete', players: 'incomplete', structure: 'warning', review: 'incomplete' }}
      />,
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    for (const tab of tabs) {
      expect(tab).toHaveAccessibleName();
      expect(tab).toHaveAccessibleDescription();
    }
    expect(tabs[0]!).toHaveAccessibleDescription(/vollständig|complete/);
  });
});

describe('SoundTestButton', () => {
  it('explains that sound is off instead of failing silently', () => {
    wrap(<SoundTestButton soundEnabled={false} voiceEnabled={false} />);
    fireEvent.click(screen.getByTestId('sound-test'));
    expect(screen.getByRole('status').textContent).toMatch(/ausgeschaltet|turned off/);
  });
});

describe('AppHeader overflow menu', () => {
  function renderSetupHeader(onShowHistory = noop) {
    return wrap(
      <AppHeader
        mode="setup"
        tournamentName=""
        clockTime=""
        settings={{ ...settings }}
        onSettingsChange={noop}
        tournamentFinished={false}
        canUseRemoteControl
        canUseTVDisplay
        canUseLeagueMode
        remoteHostConnected={false}
        tvWindowActive={false}
        onStartRemoteHost={noop}
        onToggleTVWindow={noop}
        onToggleSetupGame={noop}
        onExitToSetup={noop}
        onShowTemplates={noop}
        onToggleLeagueMode={noop}
        onShowHistory={onShowHistory}
        onShowBackup={noop}
        onShowInstallGuide={noop}
        onShowHelp={noop}
        onOpenFeatureGate={noop}
      />,
    );
  }

  it('observes a resize between the first render and subscribing to the media query', () => {
    const original = window.matchMedia;
    let narrow = true;
    const media = {
      get matches() { return narrow; },
      // The window widened just before registration, so no change event follows.
      addEventListener: () => { narrow = false; },
      removeEventListener: noop,
    };
    vi.stubGlobal('matchMedia', (query: string) => query === '(max-width: 68rem)' ? media : original(query));
    try {
      const header = renderSetupHeader();
      expect(screen.getByTestId('header-backup')).toBeVisible();
      header.unmount();
    } finally { vi.unstubAllGlobals(); }
  });

  it('moves rare actions into the ⋯ menu and runs them', () => {
    const onShowHistory = vi.fn();
    renderSetupHeader(onShowHistory);
    expect(screen.queryByTestId('header-menu-history')).toBeNull();
    fireEvent.click(screen.getByTestId('header-more'));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('header-menu-history'));
    expect(onShowHistory).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
