/**
 * Pure balance maths — no database access, so it is easy to unit test.
 * All amounts are integer paise.
 */

/**
 * Split `total` into `count` integer shares that add up exactly to `total`.
 * The first `total % count` shares get one extra paisa.
 *   splitEqually(1000, 3) -> [334, 333, 333]
 */
function splitEqually(total, count) {
  if (!Number.isInteger(total) || total < 0) throw new Error('total must be a non-negative integer');
  if (!Number.isInteger(count) || count < 1) throw new Error('count must be a positive integer');

  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}

/**
 * Net position per member.
 *   paid  = total paid for expenses
 *   share = total owed for expenses
 *   net   = paid - share + settlements sent - settlements received
 * net > 0: the group owes this member; net < 0: this member owes the group.
 *
 * @param {string[]} memberIds
 * @param {{paidBy: string, amount: number, splits: {user: string, amount: number}[]}[]} expenses
 * @param {{from: string, to: string, amount: number}[]} settlements
 * @returns {Map<string, {paid: number, share: number, net: number}>}
 */
function computeBalances(memberIds, expenses, settlements) {
  const balances = new Map();
  const entry = (id) => {
    const key = String(id);
    if (!balances.has(key)) balances.set(key, { paid: 0, share: 0, net: 0 });
    return balances.get(key);
  };

  memberIds.forEach(entry);

  expenses.forEach((expense) => {
    const payer = entry(expense.paidBy);
    payer.paid += expense.amount;
    payer.net += expense.amount;
    expense.splits.forEach((split) => {
      const person = entry(split.user);
      person.share += split.amount;
      person.net -= split.amount;
    });
  });

  settlements.forEach((s) => {
    entry(s.from).net += s.amount;
    entry(s.to).net -= s.amount;
  });

  return balances;
}

/**
 * Greedy debt simplification: repeatedly match the largest debtor with the
 * largest creditor. Produces at most (n - 1) payments and settles everyone exactly.
 *
 * @param {Map<string, {net: number}>} balances
 * @returns {{from: string, to: string, amount: number}[]}
 */
function suggestSettlements(balances) {
  const creditors = [];
  const debtors = [];
  balances.forEach(({ net }, id) => {
    if (net > 0) creditors.push({ id, amount: net });
    else if (net < 0) debtors.push({ id, amount: -net });
  });

  // Largest first; tie-break on id so results are deterministic.
  const byAmountDesc = (a, b) => b.amount - a.amount || a.id.localeCompare(b.id);
  creditors.sort(byAmountDesc);
  debtors.sort(byAmountDesc);

  const payments = [];
  let c = 0;
  let d = 0;
  while (c < creditors.length && d < debtors.length) {
    const amount = Math.min(creditors[c].amount, debtors[d].amount);
    payments.push({ from: debtors[d].id, to: creditors[c].id, amount });
    creditors[c].amount -= amount;
    debtors[d].amount -= amount;
    if (creditors[c].amount === 0) c += 1;
    if (debtors[d].amount === 0) d += 1;
  }
  return payments;
}

module.exports = { splitEqually, computeBalances, suggestSettlements };
