import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { AddOnConfig, BountyConfig, PayoutConfig, Player, RebuyConfig, TournamentResult } from '../src/domain/types';
import { LanguageProvider } from '../src/i18n';
import { ThemeProvider } from '../src/theme';
import { SettlementPanel } from '../src/components/SettlementPanel';
import { CashDesk } from '../src/components/CashDesk';
import { BountyEditor } from '../src/components/BountyEditor';
import { DealMaker } from '../src/components/DealMaker';
import { PlayerPanel } from '../src/components/PlayerPanel';
import { PayoutEditor } from '../src/components/PayoutEditor';
import {
  computePrizePoolBreakdown, defaultConfig, defaultPlayers, createTable, startDesk, buildTournamentResult,
  createFullBackup, getCached, setCached, initStorage, resetStorage, saveAtomically,
} from '../src/domain/logic';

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
  it('keeps an uncommitted prize out of backups and restores just the failed game when two payouts overlap', async () => {
    await initStorage();
    const games = ['game-a', 'game-b'].map(id => buildTournamentResult({
      ...defaultConfig(), players: defaultPlayers(3), desk: startDesk(id, []),
    }, 60, 1));
    await saveAtomically(() => setCached('history', games));
    const put = IDBObjectStore.prototype.put;
    const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function(this: IDBObjectStore, value, key) {
      const request = put.call(this, value, key);
      if (this.name === 'history' && value.id === 'game-a') this.transaction.abort();
      return request;
    });
    try {
      const view = wrap(<>{games.map(game => <SettlementPanel key={game.id} result={game} />)}</>);
      for (const panel of screen.getAllByTestId('settlement-panel')) {
        const scope = within(panel);
        fireEvent.click(scope.getByText('Kasse · Auszahlung'));
        fireEvent.click(scope.getAllByRole('button', { name: /Auszahlung bestätigen/ })[0]!);
      }
      const backup = createFullBackup('7.19.0').stores.history as TournamentResult[];
      const rowCount = () => ['game-a', 'game-b'].map(id => getCached('history').find(g => g.id === id)?.desk?.rows.length);
      await waitFor(() => expect(screen.getAllByText('Beleg drucken')).toHaveLength(1));
      expect(backup.map(g => g.desk?.rows.length)).toEqual([0, 0]);
      expect(rowCount()).toEqual([0, 1]);
      view.unmount();
      await resetStorage();
      await initStorage();
      expect(rowCount()).toEqual([0, 1]);
    } finally { spy.mockRestore(); }
  });

  it('lists the minimal transfers and switches to cash-box payouts', () => {
    wrap(<SettlementPanel result={result} />);
    expect(screen.queryByTestId('settle-transfer')).toBeNull();
    fireEvent.click(screen.getByTestId('settle-mode-direct'));
    expect(screen.getAllByTestId('settle-transfer')).toHaveLength(2);
    expect(screen.getAllByTestId('settle-transfer')[0]!.textContent).toMatch(/Ben.*Anna.*20,00/);
    fireEvent.click(screen.getByTestId('settle-mode-cashBox'));
    const rows = screen.getAllByTestId('settle-transfer');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.textContent).toMatch(/Kasse|Cash box/);
    expect(rows[0]!.textContent).toMatch(/60,00/);
  });
});

it('discards the amount when a table search loses its first entry after a remote knockout', () => {
  const players = defaultPlayers(2);
  const table = createTable('North', 4);
  table.seats[0]!.playerId = players[0]!.id;
  table.seats[1]!.playerId = players[1]!.id;
  const config = { ...defaultConfig(), players, tables: [table], desk: startDesk('round', []) };
  const desk = (cfg: typeof config) => <ThemeProvider><LanguageProvider>
    <CashDesk config={cfg} symbol="€" committed id="" onEntry={vi.fn()} query="North" onQuery={vi.fn()} onChange={vi.fn()} />
  </LanguageProvider></ThemeProvider>;
  const view = render(desk(config));
  fireEvent.change(screen.getByLabelText(/Betrag/), { target: { value: '6' } });
  expect(screen.getByText('Buchen')).toBeEnabled();
  const next = { ...table, seats: table.seats.map((s, i) => i ? s : { ...s, playerId: null }) };
  view.rerender(desk({ ...config, tables: [next] }));
  expect(screen.getByLabelText(/Betrag/)).toHaveValue('');
  expect(screen.getByText('Buchen')).toBeDisabled();
  view.rerender(desk(config));
  expect(screen.getByLabelText(/Betrag/)).toHaveValue('');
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

  it('uses the entire field for knockout attribution even with one or two search hits', () => {
    const eliminate = vi.fn();
    const entries = Array.from({ length: 10 }, (_, i) => ({ ...players[0]!, id: 'p' + i, name: i < 2 ? 'Ace ' + i : 'Seat ' + i }));
    wrap(<PlayerPanel players={entries} dealerIndex={0} buyIn={20} payout={payout} rebuyActive={false}
      rebuyConfig={rebuy} addOnConfig={addOn} addOnWindowOpen={false} bountyConfig={{ ...bounty, enabled: true }}
      onUpdateRebuys={vi.fn()} onUpdateAddOn={vi.fn()} onEliminatePlayer={eliminate}
      onReinstatePlayer={vi.fn()} onAdvanceDealer={vi.fn()} />);
    const search = screen.getByPlaceholderText(/Spieler suchen|Search players/);
    fireEvent.change(search, { target: { value: 'Ace' } });
    fireEvent.click(screen.getAllByRole('button', { name: /^(Raus|Out)$/ })[0]!);
    expect(eliminate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Seat 3' }));
    expect(eliminate).toHaveBeenCalledWith('p0', 'p3');
    fireEvent.change(search, { target: { value: 'Ace 1' } });
    expect(screen.getByRole('button', { name: /^(Raus|Out)$/ })).toBeVisible();
  });

  it('registers a trimmed name and catches duplicate names before changing the roster', () => {
    const add = vi.fn();
    wrap(<PlayerPanel players={players} dealerIndex={0} buyIn={20} payout={payout} rebuyActive={false}
      rebuyConfig={rebuy} addOnConfig={addOn} addOnWindowOpen={false} bountyConfig={bounty}
      onUpdateRebuys={vi.fn()} onUpdateAddOn={vi.fn()} onEliminatePlayer={vi.fn()}
      onReinstatePlayer={vi.fn()} onAdvanceDealer={vi.fn()} lateRegOpen onAddLatePlayer={add} />);
    fireEvent.click(screen.getByRole('button', { name: /[+] (Spieler|Player)/ }));
    const name = screen.getByRole('textbox', { name: /Nachmeldung|Late registration/ });
    const register = screen.getByRole('button', { name: /Anmelden|Register/ });
    fireEvent.change(name, { target: { value: ' aLICE ' } });
    expect(register).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent(/vergeben|already in use/);
    fireEvent.change(name, { target: { value: ' Carol ' } });
    fireEvent.click(register);
    expect(add).toHaveBeenCalledExactlyOnceWith('Carol');
    expect(name).not.toBeInTheDocument();
  });

  it('explains why additional entries and corrections are blocked when all seats are taken', () => {
    wrap(<PlayerPanel players={[...players, { ...players[0]!, id: 'p3', status: 'eliminated', name: 'Carol' }]}
      dealerIndex={0} buyIn={20} payout={payout} rebuyActive={false}
      rebuyConfig={{ ...rebuy, reEntryEnabled: true }} addOnConfig={addOn} addOnWindowOpen={false} bountyConfig={bounty}
      onUpdateRebuys={vi.fn()} onUpdateAddOn={vi.fn()} onEliminatePlayer={vi.fn()}
      onReinstatePlayer={vi.fn()} onAdvanceDealer={vi.fn()} lateRegOpen onAddLatePlayer={vi.fn()} onReEntryPlayer={vi.fn()}
      tables={[{ id: 't', status: 'active', name: 'Table', maxSeats: 2, dealerSeat: null,
        seats: players.map((p, index) => ({ playerId: p.id, seatNumber: index + 1 })) }]} />);
    expect(screen.getByRole('status')).toHaveTextContent(/Kein freier Sitz|No seats available/);
    expect(screen.getByRole('button', { name: /[+] (Spieler|Player)/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Wiedereinstieg|Re-Entry/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Zurück|Undo/ })).toBeDisabled();
  });

  it('previews the next unlocked seat and the new entry cost including bounty', () => {
    const reEnter = vi.fn();
    const eliminated: Player = { ...players[0]!, id: 'guest', name: 'Carol', status: 'eliminated', placement: 3, addOn: true };
    wrap(<PlayerPanel players={[...players, eliminated]} dealerIndex={0} buyIn={20} payout={payout} rebuyActive={false}
      rebuyConfig={{ ...rebuy, reEntryEnabled: true }} addOnConfig={addOn} addOnWindowOpen={false}
      bountyConfig={{ ...bounty, enabled: true }} onUpdateRebuys={vi.fn()} onUpdateAddOn={vi.fn()}
      onEliminatePlayer={vi.fn()} onReinstatePlayer={vi.fn()} onAdvanceDealer={vi.fn()} lateRegOpen onReEntryPlayer={reEnter}
      tables={[{ id: 't', status: 'active', name: 'North', maxSeats: 4, dealerSeat: null, seats: [
        { seatNumber: 1, playerId: 'p1' }, { seatNumber: 2, playerId: null, locked: true },
        { seatNumber: 3, playerId: 'p2' }, { seatNumber: 4, playerId: null },
      ] }]} />);
    fireEvent.click(screen.getByRole('button', { name: /Wiedereinstieg|Re-Entry/ }));
    expect(reEnter).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Carol.*2.*North.*#4.*25,00 €/ }));
    expect(reEnter).toHaveBeenCalledExactlyOnceWith('guest');
  });

  it('reserves an eliminated prize and requires the exact remaining cents in the deal dialog', () => {
    const accept = vi.fn();
    const out: Player = { ...players[0]!, id: 'guest', name: 'Carol', status: 'eliminated', placement: 3 };
    wrap(<DealMaker onClose={vi.fn()} onAcceptDeal={accept} players={[...players, out]} prizePool={33.5}
      payout={{ mode: 'percent', entries: [{ place: 1, value: 50 }, { place: 2, value: 30 }, { place: 3, value: 20 }] }} />);
    expect(screen.getByText(/reserviert.*6,70/)).toBeVisible();
    const confirm = screen.getByRole('button', { name: 'Deal bestätigen' });
    const first = screen.getByLabelText('Alice');
    fireEvent.change(first, { target: { value: '13.41' } });
    fireEvent.blur(first);
    expect(confirm).toBeDisabled();
    fireEvent.change(first, { target: { value: '13.40' } });
    fireEvent.blur(first);
    fireEvent.click(confirm);
    expect(accept).toHaveBeenCalledExactlyOnceWith(new Map([['p1', 13.4], ['p2', 13.4]]), 'even');
  });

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
    expect(screen.getByTestId('payments-panel').textContent).toMatch(/20,00/);
    fireEvent.click(screen.getByTestId('pay-toggle-p2'));
    expect(onTogglePaid).toHaveBeenCalledWith('p2');
    expect(screen.getByTestId('pay-toggle-p1').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('Mystery bounty controls', () => {
  it('separates the entry fee from the prize total and removes one chosen ticket', () => {
    const change = vi.fn();
    const bounty: BountyConfig = { enabled: true, type: 'mystery', amount: 2, mysteryPool: [10, 5] };
    wrap(<BountyEditor bounty={bounty} currency="USD" onChange={change} />);
    expect(screen.getByText(/(Lose gesamt|Total prizes) · 15 [$]/)).toBeVisible();
    expect(screen.getByText(/Bounty je Einstieg|Bounty fee per entry/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Los 1 entfernen|Remove prize 1/ }));
    expect(change).toHaveBeenCalledWith({ ...bounty, mysteryPool: [5] });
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
    expect(last.manualSplit).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Automatisch|Automatic/ }));
    expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({ manualSplit: false, rakePercent: 10 });
  });
});
