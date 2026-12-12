// Settle-up ("who pays whom") and payment tracking — pure functions, no React.

import type { Player, TournamentConfig, TournamentResult } from './types';

/** Pseudo participant for the cash box / host (receives rake, pays added money). */
export const BANK_ID = '__bank__';

export interface SettlementBalance {
  name: string;
  /** Positive: receives money. Negative: owes money. */
  net: number;
}

export interface SettlementTransfer {
  from: string;
  to: string;
  amount: number;
}

export type SettlementMode =
  /** Nobody paid yet — everything is settled afterwards with as few transfers as possible. */
  | 'direct'
  /** All entries were paid into the cash box at the table — the box pays out winners. */
  | 'cashBox';

export interface Settlement {
  mode: SettlementMode;
  balances: SettlementBalance[];
  /** Balance of the cash box (house fee minus added money, plus rounding / separate pots). */
  bank: number;
  transfers: SettlementTransfer[];
}

const cents = (n: number) => Math.round(n * 100);
const fromCents = (n: number) => n / 100;

/**
 * Greedy minimal-transfer matching: the largest debtor pays the largest creditor.
 * Produces at most (participants − 1) transfers; amounts are exact to the cent.
 */
export function minimizeTransfers(balances: SettlementBalance[]): SettlementTransfer[] {
  const creditors = balances
    .map((b) => ({ name: b.name, c: cents(b.net) }))
    .filter((b) => b.c > 0)
    .sort((a, b) => b.c - a.c || a.name.localeCompare(b.name));
  const debtors = balances
    .map((b) => ({ name: b.name, c: -cents(b.net) }))
    .filter((b) => b.c > 0)
    .sort((a, b) => b.c - a.c || a.name.localeCompare(b.name));

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i]!;
    const creditor = creditors[j]!;
    const amount = Math.min(debtor.c, creditor.c);
    if (amount > 0) transfers.push({ from: debtor.name, to: creditor.name, amount: fromCents(amount) });
    debtor.c -= amount;
    creditor.c -= amount;
    if (debtor.c === 0) i++;
    if (creditor.c === 0) j++;
  }
  return transfers;
}

/** Build the settle-up for a finished tournament. */
export function computeSettlement(result: TournamentResult, mode: SettlementMode = 'direct'): Settlement {
  const balances: SettlementBalance[] = result.players.map((p) => ({
    name: p.name,
    net: fromCents(cents(Number.isFinite(p.netBalance) ? p.netBalance : 0)),
  }));
  const playerSumCents = balances.reduce((sum, b) => sum + cents(b.net), 0);
  // Whatever the players win or lose in total ends up in (or comes from) the cash box.
  const bank = playerSumCents === 0 ? 0 : fromCents(-playerSumCents);

  if (mode === 'cashBox') {
    // Entries are already in the box: the box pays each player their winnings (payout + bounties).
    const transfers = result.players
      .map((p) => ({ name: p.name, income: cents(p.payout + (p.bountyEarned ?? 0)) }))
      .filter((p) => p.income > 0)
      .sort((a, b) => b.income - a.income || a.name.localeCompare(b.name))
      .map((p) => ({ from: BANK_ID, to: p.name, amount: fromCents(p.income) }));
    return { mode, balances, bank, transfers };
  }

  const participants = cents(bank) !== 0 ? [...balances, { name: BANK_ID, net: bank }] : balances;
  return { mode, balances, bank, transfers: minimizeTransfers(participants) };
}

/** Plain-text settle-up (WhatsApp friendly). `bankLabel` replaces the cash-box id. */
export function formatSettlementAsText(
  settlement: Settlement,
  opts: { title: string; currencySymbol: string; bankLabel: string; noTransfers: string },
): string {
  const label = (name: string) => (name === BANK_ID ? opts.bankLabel : name);
  const money = (n: number) => `${n.toFixed(2)} ${opts.currencySymbol}`;
  const lines = [`💸 ${opts.title}`, ''];
  if (settlement.transfers.length === 0) {
    lines.push(opts.noTransfers);
  } else {
    for (const tr of settlement.transfers) {
      lines.push(`${label(tr.from)} → ${label(tr.to)}: ${money(tr.amount)}`);
    }
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Payment tracking (paid / open)
// ---------------------------------------------------------------------------

type PaymentConfig = Pick<TournamentConfig, 'buyIn' | 'rebuy' | 'addOn' | 'bounty'>;

/** What this player (entry) owes in total right now: buy-in, bounty, rebuys, add-on. */
export function computePlayerDue(player: Player, config: PaymentConfig): number {
  const rebuyCost = config.rebuy.enabled ? config.rebuy.rebuyCost : config.buyIn;
  const addOnCost = config.addOn.enabled ? config.addOn.cost : config.buyIn;
  const bounty = config.bounty.enabled ? config.bounty.amount : 0;
  return fromCents(cents(config.buyIn + bounty + player.rebuys * rebuyCost + (player.addOn ? addOnCost : 0)));
}

/** Amount this player still has to pay (never negative). */
export function computePlayerOpen(player: Player, config: PaymentConfig): number {
  return fromCents(Math.max(0, cents(computePlayerDue(player, config)) - cents(player.paidAmount ?? 0)));
}

export interface PaymentSummary {
  due: number;
  paid: number;
  open: number;
  /** Number of entries with an open amount */
  openCount: number;
}

export function computePaymentSummary(players: Player[], config: PaymentConfig): PaymentSummary {
  let due = 0;
  let paid = 0;
  let open = 0;
  let openCount = 0;
  for (const p of players) {
    const d = cents(computePlayerDue(p, config));
    const o = cents(computePlayerOpen(p, config));
    due += d;
    paid += Math.min(d, cents(p.paidAmount ?? 0));
    open += o;
    if (o > 0) openCount++;
  }
  return { due: fromCents(due), paid: fromCents(paid), open: fromCents(open), openCount };
}

/** Toggle: mark the full current amount as paid, or reset to unpaid when nothing is open. */
export function togglePlayerPaid(player: Player, config: PaymentConfig): Player {
  const open = computePlayerOpen(player, config);
  return { ...player, paidAmount: open > 0 ? computePlayerDue(player, config) : 0 };
}
