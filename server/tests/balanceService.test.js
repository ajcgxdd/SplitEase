const { splitEqually, computeBalances, suggestSettlements } = require('../src/services/balanceService');

const sum = (arr) => arr.reduce((a, b) => a + b, 0);

describe('splitEqually', () => {
  test('divides evenly when possible', () => {
    expect(splitEqually(900, 3)).toEqual([300, 300, 300]);
  });

  test('gives the leftover paise to the first people so the total is exact', () => {
    const shares = splitEqually(1000, 3);
    expect(shares).toEqual([334, 333, 333]);
    expect(sum(shares)).toBe(1000);
  });

  test('handles amounts smaller than the number of people', () => {
    expect(splitEqually(2, 3)).toEqual([1, 1, 0]);
  });

  test('always sums to the total for many random inputs', () => {
    for (let i = 0; i < 500; i += 1) {
      const total = Math.floor(Math.random() * 1_000_000);
      const count = 1 + Math.floor(Math.random() * 20);
      expect(sum(splitEqually(total, count))).toBe(total);
    }
  });

  test('rejects invalid input', () => {
    expect(() => splitEqually(10.5, 2)).toThrow();
    expect(() => splitEqually(100, 0)).toThrow();
  });
});

describe('computeBalances', () => {
  const members = ['a', 'b', 'c'];

  test('members with no activity have zero balance', () => {
    const balances = computeBalances(members, [], []);
    members.forEach((m) => expect(balances.get(m)).toEqual({ paid: 0, share: 0, net: 0 }));
  });

  test('payer is credited and participants are debited', () => {
    const expenses = [
      { paidBy: 'a', amount: 900, splits: [{ user: 'a', amount: 300 }, { user: 'b', amount: 300 }, { user: 'c', amount: 300 }] },
    ];
    const balances = computeBalances(members, expenses, []);
    expect(balances.get('a')).toEqual({ paid: 900, share: 300, net: 600 });
    expect(balances.get('b').net).toBe(-300);
    expect(balances.get('c').net).toBe(-300);
  });

  test('settlements move balances toward zero', () => {
    const expenses = [{ paidBy: 'a', amount: 1000, splits: [{ user: 'a', amount: 500 }, { user: 'b', amount: 500 }] }];
    const settlements = [{ from: 'b', to: 'a', amount: 500 }];
    const balances = computeBalances(['a', 'b'], expenses, settlements);
    expect(balances.get('a').net).toBe(0);
    expect(balances.get('b').net).toBe(0);
  });

  test('net balances across the group always sum to zero', () => {
    const expenses = [
      { paidBy: 'a', amount: 1000, splits: [{ user: 'a', amount: 334 }, { user: 'b', amount: 333 }, { user: 'c', amount: 333 }] },
      { paidBy: 'b', amount: 451, splits: [{ user: 'a', amount: 226 }, { user: 'c', amount: 225 }] },
    ];
    const settlements = [{ from: 'c', to: 'a', amount: 100 }];
    const balances = computeBalances(members, expenses, settlements);
    expect(sum([...balances.values()].map((b) => b.net))).toBe(0);
  });

  test('accepts ObjectId-like values by stringifying them', () => {
    const id = { toString: () => 'a' };
    const balances = computeBalances(['a'], [{ paidBy: id, amount: 100, splits: [{ user: id, amount: 100 }] }], []);
    expect(balances.get('a')).toEqual({ paid: 100, share: 100, net: 0 });
  });
});

describe('suggestSettlements', () => {
  const toMap = (obj) => new Map(Object.entries(obj).map(([id, net]) => [id, { net }]));

  test('returns nothing when everyone is settled', () => {
    expect(suggestSettlements(toMap({ a: 0, b: 0 }))).toEqual([]);
  });

  test('one debtor pays one creditor', () => {
    expect(suggestSettlements(toMap({ a: 500, b: -500 }))).toEqual([{ from: 'b', to: 'a', amount: 500 }]);
  });

  test('settles everyone exactly with at most n-1 payments', () => {
    const nets = { a: 1500, b: -400, c: -700, d: 200, e: -600 };
    const payments = suggestSettlements(toMap(nets));
    expect(payments.length).toBeLessThanOrEqual(Object.keys(nets).length - 1);

    const after = { ...nets };
    payments.forEach(({ from, to, amount }) => {
      expect(amount).toBeGreaterThan(0);
      after[from] += amount;
      after[to] -= amount;
    });
    Object.values(after).forEach((net) => expect(net).toBe(0));
  });

  test('is deterministic for equal amounts', () => {
    const map = toMap({ b: 100, a: 100, c: -200 });
    expect(suggestSettlements(map)).toEqual([
      { from: 'c', to: 'a', amount: 100 },
      { from: 'c', to: 'b', amount: 100 },
    ]);
  });
});
