import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { AddOnConfig, BountyConfig, PayoutConfig, Player, RebuyConfig, TournamentResult } from '../src/domain/types';
import { LanguageProvider } from '../src/i18n';
import { ThemeProvider } from '../src/theme';
import { SettlementPanel } from '../src/components/SettlementPanel';
import { PlayerPanel } from '../src/components/PlayerPanel';
import { PayoutEditor } from '../src/components/PayoutEditor';
import { computePrizePoolBreakdown } from '../src/domain/logic';

function wrap(ui: ReactNode) {
  return render(<ThemeProvider><LanguageProvider>{ui}</LanguageProvider></ThemeProvider>);
}

const result: TournamentResult = {
  id: 'r1', name: 'Freitag', date: '2026-12-12T20:00:00Z', playerCount: 3, buyIn: 20, prizePool: 60,
  players: [
    { name: 'Anna', place: 1, payout: 60, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: 40 },
    { name: 'Ben', place: 2, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -20 },
    { name: 'Cem', place: 3, payout: 0, rebuys: 0, addOn: false, knockouts: 0, bountyEarned: 0, netBalance: -20 },
  ],
  bountyEnabled: false, bountyAmount: 0, rebuyEnabled: false, totalRebuys: 0, addOnEnabled: false, totalAddOns: 0,
  elapsedSeconds: 0, levelsPlayed: 0,
};

describe('SettlementPanel', () => {
  it('lists the minimal transfers and switches to cash-box payouts', () => {
    wrap(<SettlementPanel result={result} />);
    expect(screen.queryByTestId('settle-transfer')).toBeNull();
    fireEvent.click(screen.getByTestId('settle-mode-direct'));
    expect(screen.getAllByTestId('settle-transfer')).toHaveLength(2);
    expect(screen.getAllByTestId('settle-transfer')[0]!.textContent).toMatch(/Ben.*Anna.*20\.00/);
    fireEvent.click(screen.getByTestId('settle-mode-cashBox'));
    const rows = screen.getAllByTestId('settle-transfer');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.textContent).toMatch(/Kasse|Cash box/);
    expect(rows[0]!.textContent).toMatch(/60\.00/);
  });
});

describe('PlayerPanel payment tracking', () => {
  const rebuy: RebuyConfig = {
    enabled: false, limitType: 'levels', levelLimit: 4, timeLimit: 3600, rebuyCost: 10, rebuyChips: 20000,
    maxRebuysPerPlayer: 0, separatePot: false, reEntryEnabled: false, maxReEntries: 1,
  };
  const addOn: AddOnConfig = { enabled: false, cost: 10, chips: 20000 };
  const bounty: BountyConfig = { enabled: false, amount: 5, type: 'fixed' };
  const payout: PayoutConfig = { mode: 'percent', entries: [{ place: 1, value: 100 }] };
  const players: Player[] = [
    { id: 'p1', name: 'Alice', status: 'active', rebuys: 0, addOn: false, knockouts: 0, placement: null, eliminatedBy: null, paidAmount: 20 },
    { id: 'p2', name: 'Bob', status: 'active', rebuys: 0, addOn: false, knockouts: 0, placement: null, eliminatedBy: null },
  ];

  it('shows the open count and toggles a payment', () => {
    const onTogglePaid = vi.fn();
    wrap(
      <PlayerPanel
        players={players} dealerIndex={0} buyIn={20} payout={payout} rebuyActive={false}
        rebuyConfig={rebuy} addOnConfig={addOn} addOnWindowOpen={false} bountyConfig={bounty}
        onUpdateRebuys={vi.fn()} onUpdateAddOn={vi.fn()} onEliminatePlayer={vi.fn()}
        onReinstatePlayer={vi.fn()} onAdvanceDealer={vi.fn()} onTogglePaid={onTogglePaid}
      />,
    );
    const toggle = screen.getByTestId('payments-toggle');
    expect(toggle.textContent).toContain('1');
    fireEvent.click(toggle);
    expect(screen.getByTestId('payments-panel').textContent).toMatch(/20\.00/);
    fireEvent.click(screen.getByTestId('pay-toggle-p2'));
    expect(onTogglePaid).toHaveBeenCalledWith('p2');
    expect(screen.getByTestId('pay-toggle-p1').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('PayoutEditor house fee', () => {
  it('stores the house fee on the payout config and keeps it when a template is applied', () => {
    const onChange = vi.fn();
    const payout: PayoutConfig = { mode: 'percent', entries: [{ place: 1, value: 100 }], rakePercent: 10 };
    const players: Player[] = Array.from({ length: 8 }, (_, i) => ({
      id: `p${i}`, name: `P${i}`, status: 'active' as const, rebuys: 0, addOn: false, knockouts: 0, placement: null, eliminatedBy: null,
    }));
    const breakdown = computePrizePoolBreakdown(players, 10, undefined, undefined, false, payout);
    wrap(<PayoutEditor payout={payout} onChange={onChange} prizePool={breakdown.net} breakdown={breakdown} playerCount={8} />);
    expect(screen.getByTestId('payout-breakdown').textContent).toMatch(/80.*8.*72/);
    fireEvent.change(screen.getByTestId('payout-template'), { target: { value: 'top-heavy' } });
    const last = onChange.mock.calls.at(-1)?.[0] as PayoutConfig;
    expect(last.entries.length).toBeGreaterThan(1);
    expect(last.rakePercent).toBe(10);
  });
});
