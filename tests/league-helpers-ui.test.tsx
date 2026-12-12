import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { ExtendedLeagueStanding, Player } from '../src/domain/types';
import { LanguageProvider } from '../src/i18n';
import { ThemeProvider } from '../src/theme';
import { DisplayMode } from '../src/components/display/DisplayMode';
import { PlayerManager } from '../src/components/PlayerManager';
import { LeagueScreen } from '../src/components/display/LeagueScreen';
import { defaultConfig } from '../src/domain/logic';

function wrap(ui: ReactNode) {
  return render(<ThemeProvider><LanguageProvider>{ui}</LanguageProvider></ThemeProvider>);
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterAll(() => {
  vi.unstubAllGlobals();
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
