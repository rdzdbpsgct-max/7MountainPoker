import { act, render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { ExtendedLeagueStanding, Player } from '../src/domain/types';
import { LanguageProvider } from '../src/i18n';
import { ThemeProvider } from '../src/theme';
import { CrossDeviceDisplay } from '../src/components/display/CrossDeviceDisplay';
import { withDisplayContract, type DisplayMessage } from '../src/domain/displayChannel';
import { DisplayMode } from '../src/components/display/DisplayMode';
import { PlayerManager } from '../src/components/PlayerManager';
import { LeagueCharts } from '../src/components/LeagueCharts';
import { LeagueScreen } from '../src/components/display/LeagueScreen';
import { defaultConfig, defaultPlayers } from '../src/domain/logic';

function wrap(ui: ReactNode) {
  return render(<ThemeProvider><LanguageProvider>{ui}</LanguageProvider></ThemeProvider>);
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

let deliver: (msg: DisplayMessage) => void;
vi.mock('../src/domain/remote', async importOriginal => ({
  ...await importOriginal<typeof import('../src/domain/remote')>(),
  RemoteController: class {
    constructor(_host: string, callbacks: { onDisplay: typeof deliver }) { deliver = callbacks.onDisplay; }
    destroy() {}
  },
}));

it('ignores a foreign level when interpolating a coupled TV clock', () => {
  vi.useFakeTimers();
  const view = wrap(<CrossDeviceDisplay hostPeerId="test" secret="local" />);
  try {
    const config = defaultConfig();
    act(() => deliver(withDisplayContract({ type: 'full-state', payload: {
      timerState: { remainingSeconds: 600, currentLevelIndex: 0, status: 'running', startedAt: null, remainingAtStart: null },
      levels: [config.levels[0]!], tournamentName: 'Test', activePlayerCount: 0, totalPlayerCount: 0,
      isBubble: false, isLastHand: false, isHandForHand: false, players: [], dealerIndex: 0, buyIn: 0,
      payout: config.payout, rebuy: config.rebuy, addOn: config.addOn, bounty: config.bounty,
      averageStack: 0, tournamentElapsed: 0, displayLayout: 'timer-only',
    } })));
    const clock = screen.getByTestId('tv-time');
    expect(clock).toHaveTextContent('10:00');
    for (const status of ['running', 'paused'] as const) {
      act(() => deliver(withDisplayContract({ type: 'timer-tick', payload: {
        remainingSeconds: 90, currentLevelIndex: 1, status,
      } })));
      act(() => vi.advanceTimersByTime(1000));
      expect(clock).toHaveTextContent(status === 'running' ? '09:59' : '09:58');
    }
    act(() => deliver(withDisplayContract({ type: 'timer-tick', payload: {
      remainingSeconds: 659, currentLevelIndex: 0, status: 'paused',
    } })));
    act(() => vi.advanceTimersByTime(1000));
    expect(clock).toHaveTextContent('10:59');
    expect(clock).toHaveAttribute('data-status', 'paused');
  } finally {
    view.unmount();
    vi.useRealTimers();
  }
});

it('uses the blind schedule if no selected TV screen has data, keeping deselected names hidden', () => {
  const view = wrap(<CrossDeviceDisplay hostPeerId="test" secret="local" />);
  const config = defaultConfig();
  const players = defaultPlayers(2);
  players[0]!.name = 'Private name';
  for (const displayScreens of [
    [{ id: 'players', enabled: true }], [{ id: 'players', enabled: false }],
    [{ id: 'league', enabled: true }], [{ id: 'highlights', enabled: true }], [],
  ] as const) {
    act(() => deliver(withDisplayContract({ type: 'full-state', payload: {
      timerState: { remainingSeconds: 100, currentLevelIndex: 0, status: 'paused', startedAt: null, remainingAtStart: null },
      levels: config.levels, tournamentName: 'Test', activePlayerCount: 2, totalPlayerCount: 2,
      isBubble: false, isLastHand: false, isHandForHand: false, players, dealerIndex: 0, buyIn: 0,
      payout: config.payout, rebuy: config.rebuy, addOn: config.addOn, bounty: config.bounty,
      averageStack: 0, tournamentElapsed: 0, displayScreens: [...displayScreens],
    } })));
    const panel = screen.getByTestId('tv-secondary');
    if (displayScreens[0]?.id === 'players' && displayScreens[0].enabled) {
      expect(panel).toHaveTextContent('Private name');
    } else {
      expect(panel).not.toHaveTextContent('Private name');
      expect(panel).toHaveTextContent('Blindstruktur');
    }
  }
  view.unmount();
});

it.each(['de', 'en'])('labels chart dates in %s and keeps undated game days visible', language => {
  const previous = localStorage.getItem('poker-timer-language');
  localStorage.setItem('poker-timer-language', language);
  try {
    const gameDays = ['', '2026-03-21'].map((date, i) => ({
      date, id: String(i), leagueId: 'league', participants: [], totalPrizePool: 0, totalBuyIns: 0, cashBalance: 0,
    }));
    wrap(<LeagueCharts gameDays={gameDays} standings={[]} currency="EUR" currencySymbol="€" />);
    expect(screen.getByText('–')).toBeInTheDocument();
    expect(screen.getByText(language === 'de' ? '21.3.' : '3/21')).toBeInTheDocument();
  } finally {
    if (previous === null) localStorage.removeItem('poker-timer-language');
    else localStorage.setItem('poker-timer-language', previous);
  }
});

describe('TV branding', () => {
  it('shows club name, logo and a pinnable sponsor slide', () => {
    const config = defaultConfig();
    wrap(
      <DisplayMode
        timerState={{ currentLevelIndex: 0, remainingSeconds: 600, status: 'paused', startedAt: null, remainingAtStart: null }}
        levels={config.levels}
        tournamentName="Freitagsrunde"
        activePlayerCount={config.players.length}
        totalPlayerCount={config.players.length}
        isBubble={false}
        isLastHand={false}
        onExit={vi.fn()}
        players={config.players}
        dealerIndex={0}
        buyIn={config.buyIn}
        payout={config.payout}
        rebuy={config.rebuy}
        addOn={config.addOn}
        bounty={config.bounty}
        averageStack={config.startingChips}
        tournamentElapsed={0}
        branding={{ clubName: 'Pokerrunde 7', sponsorText: 'Getränke von Kiosk Müller', logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=' }}
      />,
    );
    expect(screen.getByText('Pokerrunde 7')).toBeInTheDocument();
    expect(screen.getByTestId('display-logo')).toBeInTheDocument();
    expect(screen.getByTestId('display-root').getAttribute('style') ?? '').toContain('translate');
    fireEvent.click(screen.getByRole('button', { name: /Club \/ Sponsor|Club \/ sponsor/ }));
    expect(screen.getByTestId('display-sponsor').textContent).toContain('Kiosk Müller');
  });
});

describe('PlayerManager paste list', () => {
  it('replaces the player list with pasted names', () => {
    const onChange = vi.fn();
    const players: Player[] = [
      { id: 'a', name: 'Spieler 1', status: 'active', rebuys: 0, addOn: false, placement: null, eliminatedBy: null, knockouts: 0 },
      { id: 'b', name: 'Spieler 2', status: 'active', rebuys: 0, addOn: false, placement: null, eliminatedBy: null, knockouts: 0 },
    ];
    wrap(<PlayerManager players={players} dealerIndex={0} onChange={onChange} />);
    fireEvent.click(screen.getByTestId('player-paste-toggle'));
    const apply = screen.getByTestId('player-paste-apply');
    expect(apply).toBeDisabled();
    fireEvent.change(screen.getByTestId('player-paste-input'), { target: { value: '1. Anna\n2. Ben\n3. Cem' } });
    fireEvent.click(apply);
    const [next] = onChange.mock.calls.at(-1) as [Player[], number];
    expect(next.map((p) => p.name)).toEqual(['Anna', 'Ben', 'Cem']);
  });
});

describe('qualification badge', () => {
  it('marks qualified players on the TV league screen', () => {
    const base = {
      points: 10, tournaments: 3, wins: 1, cashes: 2, avgPlace: 2, bestPlace: 1, totalCost: 60, totalPayout: 80,
      netBalance: 20, participationRate: 1, knockouts: 2, corrections: 0,
    };
    const standings: ExtendedLeagueStanding[] = [
      { ...base, name: 'Anna', rank: 1, qualified: true },
      { ...base, name: 'Ben', rank: 2, points: 8, qualified: false },
    ];
    wrap(<LeagueScreen leagueName="Jahresliga" standings={standings} />);
    expect(screen.getAllByLabelText(/Qualifiziert|Qualified/)).toHaveLength(1);
  });
});
