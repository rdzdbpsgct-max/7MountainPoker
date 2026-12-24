export interface ChipStock { value: number; count: number; color: string }
export interface Inventory { name: string; chips: ChipStock[] }
export const MAX_STACK = 250_000;
export const MAX_CASES = 20;
export type CaseBook = { cases: Inventory[] };

export function validCase(input: unknown): input is Inventory {
  const box = input as Inventory;
  return !!box && typeof box.name === 'string' && box.name.trim().length > 0 && box.name.length <= 60 &&
    Array.isArray(box.chips) && box.chips.length > 0 && box.chips.length <= 10 &&
    box.chips.every(c => c && Number.isInteger(c.count) && c.count >= 0 && c.count <= 9999 &&
      Number.isInteger(c.value) && c.value > 0 && c.value <= MAX_STACK &&
      typeof c.color === 'string' && /^#[\da-f]{6}$/i.test(c.color)) &&
    new Set(box.chips.map(c => c.value)).size === box.chips.length;
}

export function validCaseBook(input: unknown): input is CaseBook {
  const cases = (input as CaseBook)?.cases;
  return Array.isArray(cases) && cases.length <= MAX_CASES && cases.every(validCase) &&
    new Set(cases.map(c => c.name.trim().toLowerCase())).size === cases.length;
}

function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

// Bounded change in O(colours × target / gcd). The last coin on each
// reachable path lets us recover an exact stack even for unusual values.
function makeStack(chips: ChipStock[], capacity: number[], target: number) {
  // Empty colours and denominations larger than the stack cannot help.
  // Ignore them in the GCD so they do not inflate the search space.
  const unit = chips.reduce((n, chip, i) => capacity[i] && chip.value <= target ? gcd(n, chip.value) : n, 0);
  if (!unit) return { value: 0, stack: chips.map(() => 0) };
  const limit = Math.floor(target / unit);
  const last = new Int8Array(limit + 1).fill(-1);
  last[0] = chips.length;
  const used = new Uint16Array(limit + 1);
  for (let i = chips.length - 1; i >= 0 && last[limit] === -1; --i) {
    if (!capacity[i] || chips[i]!.value > target) continue;
    const value = chips[i]!.value / unit;
    for (let sum = value; sum <= limit; sum++) {
      if (last[sum] !== -1) continue;
      const prev = sum - value;
      const count = last[prev] === i ? used[prev]! : 0;
      if (last[prev] !== -1 && count < capacity[i]!) {
        last[sum] = i;
        used[sum] = count + 1;
      }
    }
  }
  let best = limit;
  while (last[best] === -1) best--;
  const stack = chips.map(() => 0);
  for (let sum = best; sum > 0;) {
    const i = last[sum]!;
    stack[i]!++;
    sum -= chips[i]!.value / unit;
  }
  return { value: best * unit, stack };
}

export function planCase(box: Inventory, players: number, extra: number, target: number) {
  if (!validCase(box) || !Number.isInteger(players) || players < 2 || players > 96 ||
      !Number.isInteger(extra) || extra < 0 || extra > 96 ||
      !Number.isInteger(target) || target <= 0 || target > MAX_STACK) return null;
  const chips = [...box.chips].sort((a, b) => a.value - b.value);
  const entries = players + extra;
  const capacityFor = (count: number) => chips.map(c => Math.floor(c.count / count));
  const capacity = capacityFor(entries);
  const exact = makeStack(chips, capacity, target);
  let min = exact.value === target ? entries : 0;
  let max = Math.min(Math.floor(chips.reduce((s, c) => s + c.count * c.value, 0) / target), 192);
  if (exact.value < target) max = Math.min(max, entries - 1);
  // Identical stacks are still feasible after removing any participant.
  while (min < max) {
    const n = Math.ceil((min + max) / 2);
    if (makeStack(chips, capacityFor(n), target).value === target) min = n;
    else max = n - 1;
  }
  // Prefer manageable amounts of small change, without sacrificing feasibility.
  let stack = exact.stack;
  for (const share of [8, 4, 2]) {
    const base = chips.map((c, i) => Math.min(capacity[i]!, Math.floor(exact.value / (c.value * chips.length)), share));
    const remaining = exact.value - chips.reduce((s, c, i) => s + base[i]! * c.value, 0);
    const rest = makeStack(chips, capacity.map((n, i) => n - base[i]!), remaining);
    if (rest.value === remaining) {
      stack = rest.stack.map((n, i) => n + base[i]!);
      break;
    }
  }
  const rows = chips.map((c, i) => ({
    ...c, each: stack[i]!, issued: stack[i]! * players, reserved: stack[i]! * extra, bank: c.count - stack[i]! * entries,
  }));
  const first = rows.find(row => row.issued > 0);
  const next = first && rows.find(row => row.value > first.value && row.count > 0);
  const exchange = first && next ? {
    from: first.value, to: next.value, bank: next.bank,
    needed: Math.ceil(first.value * (first.issued + first.reserved) / next.value),
  } : null;
  return { rows, value: exact.value, maxEntries: min, exchange };
}
