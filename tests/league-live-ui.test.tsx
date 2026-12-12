import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import { LanguageProvider } from '../src/i18n';
import { ThemeProvider } from '../src/theme';
import { LeagueLiveTable } from '../src/components/LeagueLiveTable';
import { LeagueScreen } from '../src/components/display/LeagueScreen';
import { RankChangeBadge } from '../src/components/RankChangeBadge';
import type { ExtendedLeagueStanding } from '../src/domain/types';

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <LanguageProvider>{children}</LanguageProvider>
    </ThemeProvider>
  );
}

function standing(overrides: Partial<ExtendedLeagueStanding>): ExtendedLeagueStanding {
  return {
    name: 'X', points: 0, tournaments: 1, wins: 0, cashes: 0, avgPlace: 0, bestPlace: 0,
    totalCost: 0, totalPayout: 0, netBalance: 0, participationRate: 1, knockouts: 0,
    corrections: 0, rank: 1,
    ...overrides,
  };
}

const liveStandings: ExtendedLeagueStanding[] = [
  standing({ name: 'Anna', rank: 1, points: 12, liveStatus: 'active', livePoints: 2, rankChange: 1 }),
  standing({ name: 'Ben', rank: 2, points: 10, liveStatus: 'eliminated', livePlace: 6, livePoints: 0, rankChange: -1 }),
  standing({ name: 'Cem', rank: 3, points: 2, liveStatus: 'active', livePoints: 2, rankChange: undefined }),
  standing({ name: 'Dora', rank: 4, points: 1, rankChange: 0 }),
];

describe('LeagueLiveTable', () => {
  it('shows live badge, status per player and the hint', () => {
    render(
      <LeagueLiveTable leagueName="Jahresliga · 2027" standings={liveStandings} isLive onClose={() => {}} />,
      { wrapper: Wrapper },
    );
    expect(screen.getByRole('dialog', { name: 'Liga-Tabelle live' })).toBeInTheDocument();
    expect(screen.getByText('Jahresliga · 2027')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getAllByText(/im Spiel/)).toHaveLength(2);
    expect(screen.getByText('Platz 6')).toBeInTheDocument();
    expect(screen.getAllByText('mind. +2')).toHaveLength(2);
    expect(screen.getByText(/Ausgeschiedene Spieler zählen/)).toBeInTheDocument();
  });

  it('hides live columns when the tournament is no longer counted provisionally', () => {
    render(
      <LeagueLiveTable leagueName="Liga" standings={[standing({ name: 'Anna' })]} isLive={false} onClose={() => {}} />,
      { wrapper: Wrapper },
    );
    expect(screen.queryByText('Live')).not.toBeInTheDocument();
    expect(screen.queryByText('Heute')).not.toBeInTheDocument();
  });

  it('closes via the close button', () => {
    const onClose = vi.fn();
    render(
      <LeagueLiveTable leagueName="Liga" standings={liveStandings} isLive onClose={onClose} />,
      { wrapper: Wrapper },
    );
    fireEvent.click(screen.getByLabelText('Liga-Tabelle schließen'));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('RankChangeBadge', () => {
  it('renders up, down, unchanged and new', () => {
    const { rerender } = render(<RankChangeBadge change={2} />, { wrapper: Wrapper });
    expect(screen.getByText('▲2')).toBeInTheDocument();
    rerender(<RankChangeBadge change={-3} />);
    expect(screen.getByText('▼3')).toBeInTheDocument();
    rerender(<RankChangeBadge change={0} />);
    expect(screen.getByLabelText('unverändert')).toBeInTheDocument();
    rerender(<RankChangeBadge change={undefined} />);
    expect(screen.getByText('Neu')).toBeInTheDocument();
  });
});

describe('LeagueScreen (TV) live mode', () => {
  it('shows live badge and today column when live fields are present', () => {
    render(<LeagueScreen leagueName="Jahresliga" standings={liveStandings} />, { wrapper: Wrapper });
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByText('Heute')).toBeInTheDocument();
    expect(screen.getByText('Platz 6')).toBeInTheDocument();
  });

  it('stays in classic mode without live fields', () => {
    render(<LeagueScreen leagueName="Jahresliga" standings={[standing({ name: 'Anna' })]} />, { wrapper: Wrapper });
    expect(screen.queryByText('Live')).not.toBeInTheDocument();
    expect(screen.queryByText('Heute')).not.toBeInTheDocument();
  });
});
