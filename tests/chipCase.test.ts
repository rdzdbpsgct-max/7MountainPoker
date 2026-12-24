import { planCase, validCaseBook, type Inventory } from '../src/domain/chipCase';

function stock(values: number[], counts: number[]): Inventory {
  return { name: 'A', chips: values.map((value, i) => ({ value, count: counts[i]!, color: '#338877' })) };
}

describe('physical chip inventory', () => {
  it('reserves an exact identical stack for every entry, never exceeding stock', () => {
    const box = stock([25, 100, 500, 1000, 5000], [150, 150, 100, 75, 25]);
    const plan = planCase(box, 8, 2, 20000)!;
    expect(plan.value).toBe(20000);
    expect(plan.rows.reduce((sum, r) => sum + r.each * r.value, 0)).toBe(20000);
    for (const row of plan.rows) {
      expect(row.bank).toBeGreaterThanOrEqual(0);
      expect(row.reserved).toBe(row.each * 2);
      expect(row.issued).toBe(row.each * 8);
      expect(row.bank + row.issued + row.reserved).toBe(row.count);
    }
  });

  it('finds exact solutions where greedy allocation fails', () => {
    const plan = planCase(stock([4, 3], [4, 4]), 2, 0, 6)!;
    expect(plan.rows.map(c => c.each)).toEqual([2, 0]);
    expect(plan.maxEntries).toBe(2);
  });

  it('offers the largest smaller identical stack and reports true capacity', () => {
    const plan = planCase(stock([25, 100], [8, 7]), 4, 0, 200)!;
    expect(plan.value).toBe(150);
    expect(plan.maxEntries).toBe(3);
    expect(plan.exchange).toMatchObject({ needed: 2, bank: 3 });
  });

  it('does not silently spend reserved chips in a colour-up', () => {
    const plan = planCase(stock([25,100], [12,3]), 2, 1, 200)!;
    expect(plan.exchange).toMatchObject({ needed: 3, bank: 0 });
    expect(plan.maxEntries).toBe(3);
  });

  it('agrees with enumeration across awkward inventories and targets', () => {
    const box = stock([3,5,11], [14,7,5]);
    for (let n = 2; n <= 6; n++) for (let t = 1; t <= 50; t++) {
      let best = 0;
      for (let i = 0; i <= 14/n; i++) for (let j = 0; j <= 7/n; j++) for (let k = 0; k <= 5/n; k++) {
        const value = 3*i + 5*j + 11*k;
        if (value <= t) best = Math.max(value, best);
      }
      const result = planCase(box, n, 0, t)!;
      expect(result.value).toBe(best);
      expect(result.rows.reduce((s, row) => s + row.each * row.value, 0)).toBe(best);
      expect(result.rows.every(row => row.bank >= 0)).toBe(true);
    }
  });

  it('rejects duplicate names, values and malformed backup data', () => {
    const box = stock([25], [5]);
    expect(validCaseBook({ cases: [box] })).toBe(true);
    for (const cases of [[null], [box, { ...box, name: ' a ' }], [stock([1,1],[4,5])], [stock([1],[2.5])],
      [stock([2],[-1])], [stock([250001],[5])], [stock([1],[10000])], [stock([],[])], [stock([1],[Infinity])]]) {
      expect(validCaseBook({ cases })).toBe(false);
    }
    expect(planCase(box, 2, 0, 999999999)).toBeNull();
    expect(planCase(box, 1, 2, 25)).toBeNull();
    expect(planCase(box, 2, 0, 24)?.value).toBe(0);
  });
});
