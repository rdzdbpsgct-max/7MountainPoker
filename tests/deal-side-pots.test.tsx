import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../src/i18n';
import { calculateSidePots, computeIcmChop, computeIcmEquity, defaultPlayers, resolvePotWinners } from '../src/domain/logic';
import { DealMaker } from '../src/components/DealMaker';
import { IcmCalculator } from '../src/components/IcmCalculator';
import { SidePotCalculator } from '../src/components/SidePotCalculator';

const players = defaultPlayers(3).map((player, index) => ({
  ...player, name: ['A', 'B', 'C'][index]!, chips: [undefined, 2000, 1000][index],
}));
const payout = { mode: 'percent' as const, entries: [{ place: 1, value: 50 }, { place: 2, value: 30 }, { place: 3, value: 20 }] };

describe('deal estimates', () => {
  it('reserves the paid final place for the stack that just went out', async () => {
    const shares = await computeIcmChop([0, 5000, 1000], [40, 24, 16]);
    expect(shares.map(s => s.amount)).toEqual([16, 37.33, 26.67]);
  });

  it('shares tied last places without counting them again for the winner', async () => {
    expect(await computeIcmEquity([10, 0, 0], [40, 24, 16])).toEqual([40, 20, 20]);
  });

  it.each([undefined, 0])('disables ICM and chip chop for %s chips and labels the actual method', chips => {
    const accept = vi.fn();
    const roster = [{ ...players[0]!, chips }, ...players.slice(1)];
    render(<LanguageProvider><DealMaker players={roster} payout={payout} prizePool={80}
      onClose={vi.fn()} onAcceptDeal={accept} /></LanguageProvider>);
    expect(screen.getByRole('button', { name: 'ICM Chop' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Chip Chop' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/A/);
    fireEvent.click(screen.getByRole('button', { name: 'Deal bestätigen' }));
    expect(accept).toHaveBeenCalledWith(expect.any(Map), 'even');
  });

  it('uses the remaining cent-accurate pool in the standalone calculator once every stack is entered', async () => {
    const roster = [players[0]!, players[1]!, { ...players[2]!, status: 'eliminated' as const, placement: 3 }];
    render(<LanguageProvider><IcmCalculator players={roster} payout={payout} prizePool={33.50}
      onClose={vi.fn()} /></LanguageProvider>);
    expect(screen.getByRole('status')).toHaveTextContent(/A/);
    expect(screen.queryByRole('table')).toBeNull();
    const input = screen.getByLabelText('A');
    fireEvent.change(input, { target: { value: '2000' } });
    fireEvent.blur(input);
    expect(await screen.findAllByText('€13,40')).toHaveLength(2);
  });
});

describe('uncalled bets', () => {
  it('combines folded contributions, then returns uncalled chips without a winner selection', () => {
    const hand = [
      { id: 'a', name: 'A', invested: 100, status: 'folded' as const },
      { id: 'b', name: 'B', invested: 300, status: 'all-in' as const },
      { id: 'c', name: 'C', invested: 450, status: 'active' as const },
    ];
    const { pots, total } = calculateSidePots(hand);
    expect(pots).toMatchObject([
      { type: 'main', index: 0, amount: 700, eligiblePlayerIds: ['b', 'c'] },
      { type: 'return', index: 1, amount: 150, eligiblePlayerIds: ['c'] },
    ]);
    const payout = resolvePotWinners(hand, pots, [{ potIndex: 0, winnerIds: ['b'] }]);
    expect(payout.payouts.map(p => p.payout)).toEqual([0, 700, 150]);
    expect(payout.total).toBe(total);
  });

  it('shows a return without asking for an extra winner', () => {
    render(<LanguageProvider><SidePotCalculator onClose={vi.fn()} /></LanguageProvider>);
    expect(screen.getByText(/Zurück an Spieler 1/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Spieler 2' }));
    expect(screen.getByRole('button', { name: /Auszahlung anzeigen/ })).toBeEnabled();
  });
});
