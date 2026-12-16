import { moneyDigits } from './format';
// Settle-up ("who pays whom") and payment tracking — pure functions, no React.

import type { EntryPaymentCents, Player, TournamentConfig, TournamentResult } from './types';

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
  | 'cashBox'
  /** Some or all entries have payments recorded by the host. */
  | 'recorded';

export interface Settlement {
  mode: SettlementMode;
  /** Remaining transfers after crediting payments. Economic balances stay in the result. */
  balances: SettlementBalance[];
  /** Amount still owed to (positive) or by (negative) the cash box. */
  bank: number;
  /** Gross amounts before offsetting winnings. Missing on shared and older results. */
  payments: { paid: number; open: number } | null;
  transfers: SettlementTransfer[];
}

export const cents = (n: number) => Number.isFinite(n) ? Math.round(n * 100) : 0;
export const fromCents = (n: number) => n / 100;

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

/** Credit payments once. Only untracked games need a manual cash-box assumption. */
export function computeSettlement(result: TournamentResult, mode: SettlementMode = 'direct'): Settlement {
  const hasPayments = result.players.some((p) => cents(p.paidAmount ?? 0) > 0) ||
    !!result.desk?.rows.some(row => row.kind === 'prize');
  const known = result.players.every((p) => p.paidAmount !== undefined && Number.isFinite(p.paidAmount) && p.paidAmount >= 0);
  const useCashBox = !hasPayments && mode === 'cashBox';
  let paid = 0;
  let open = 0;
  let bankCents = 0;
  const balances = result.players.map((p) => {
    const income = cents(p.payout) + cents(p.bountyEarned ?? 0);
    const net = cents(p.netBalance);
    const cost = p.totalCost === undefined ? income - net : cents(p.totalCost);
    const credited = Math.max(0, cents(p.paidAmount ?? 0));
    paid += credited;
    open += p.entryPayments?.reduce((sum, entry) => sum + entry.open, 0) ?? Math.max(0, cost - credited);
    const disbursed = result.desk?.rows.reduce((sum, row) =>
      !row.entry && row.person && row.person === p.ledgerId ? sum - row.amount : sum, 0) ?? 0;
    const remaining = (useCashBox ? income : net + credited) - disbursed;
    bankCents -= remaining;
    return { name: p.name, net: fromCents(remaining) };
  });
  const bank = fromCents(bankCents);
  const participants = bankCents !== 0 ? [...balances, { name: BANK_ID, net: bank }] : balances;
  return {
    mode: hasPayments ? 'recorded' : useCashBox ? 'cashBox' : 'direct',
    payments: known ? { paid: fromCents(paid), open: fromCents(open) } : null,
    balances,
    bank,
    transfers: minimizeTransfers(participants),
  };
}

/** Plain-text settle-up (WhatsApp friendly). `bankLabel` replaces the cash-box id. */
export function formatSettlementAsText(
  settlement: Settlement,
  opts: { title: string; currencySymbol: string; bankLabel: string; noTransfers: string; locale?: string | undefined },
): string {
  const label = (name: string) => (name === BANK_ID ? opts.bankLabel : name);
  const money = (n: number) => `${n.toLocaleString(opts.locale ?? 'en', moneyDigits)} ${opts.currencySymbol}`;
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

/** One entry, in cents. A corrected rebuy can leave a credit to refund. */
export function computeEntryPaymentCents(player: Player, config: PaymentConfig): EntryPaymentCents {
  const buyIn = cents(config.buyIn);
  const rebuys = player.rebuys * (config.rebuy.enabled ? cents(config.rebuy.rebuyCost) : buyIn);
  const addOn = player.addOn ? (config.addOn.enabled ? cents(config.addOn.cost) : buyIn) : 0;
  const bounty = config.bounty.enabled ? cents(config.bounty.amount) : 0;
  const due = buyIn + rebuys + addOn + bounty;
  const paid = Math.max(0, cents(player.paidAmount ?? 0));
  return { buyIn, rebuys, addOn, bounty, due, paid, open: Math.max(0, due - paid) };
}

/** What this player (entry) owes in total right now: buy-in, bounty, rebuys, add-on. */
export function computePlayerDue(player: Player, config: PaymentConfig): number {
  return fromCents(computeEntryPaymentCents(player, config).due);
}

/** Amount this player still has to pay (never negative). */
export function computePlayerOpen(player: Player, config: PaymentConfig): number {
  return fromCents(computeEntryPaymentCents(player, config).open);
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
    const entry = computeEntryPaymentCents(p, config);
    due += entry.due;
    paid += entry.paid;
    open += entry.open;
    if (entry.open > 0) openCount++;
  }
  return { due: fromCents(due), paid: fromCents(paid), open: fromCents(open), openCount };
}

/** Toggle: mark the full current amount as paid, or reset to unpaid when nothing is open. */
export function togglePlayerPaid(player: Player, config: PaymentConfig): Player {
  const open = computePlayerOpen(player, config);
  return { ...player, paidAmount: open > 0 ? computePlayerDue(player, config) : 0 };
}
