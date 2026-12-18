const Expense = require('../models/Expense');
const ApiError = require('../utils/ApiError');
const { splitEqually } = require('./balanceService');
const { USER_FIELDS } = require('./groupService');

function populateExpense(query) {
  return query.populate('paidBy', USER_FIELDS).populate('splits.user', USER_FIELDS);
}

function assertMembers(group, ids, label) {
  const outsiders = ids.filter((id) => !group.hasMember(id));
  if (outsiders.length) {
    throw ApiError.badRequest(`${label} must be members of this group`, [
      { path: `body.${label}`, message: `Not group members: ${outsiders.join(', ')}` },
    ]);
  }
}

/** Turns a validated request body into the stored splits array. */
function buildSplits(group, body) {
  assertMembers(group, [body.paidBy], 'paidBy');

  if (body.splitType === 'equal') {
    assertMembers(group, body.participants, 'participants');
    const shares = splitEqually(body.amount, body.participants.length);
    return body.participants.map((user, i) => ({ user, amount: shares[i] }));
  }

  const users = body.splits.map((s) => s.user);
  assertMembers(group, users, 'splits');
  // Zero shares carry no information; drop them.
  return body.splits.filter((s) => s.amount > 0);
}

async function findInGroup(group, expenseId) {
  const expense = await Expense.findOne({ _id: expenseId, group: group._id });
  if (!expense) throw ApiError.notFound('Expense not found');
  return expense;
}

/**
 * Members can only leave with a zero balance. Changing an old expense that involves
 * someone who has left would give them a balance again that nobody could settle, so we block it.
 */
function assertNoFormerMembers(group, expense) {
  const involved = [expense.paidBy, ...expense.splits.map((s) => s.user)];
  if (involved.some((id) => !group.hasMember(id))) {
    throw ApiError.conflict('This expense involves someone who has left the group, so it can no longer be changed');
  }
}

function listExpenses(group) {
  return populateExpense(Expense.find({ group: group._id }).sort({ date: -1, createdAt: -1 }));
}

async function createExpense(group, userId, body) {
  const expense = await Expense.create({
    group: group._id,
    description: body.description,
    amount: body.amount,
    paidBy: body.paidBy,
    splitType: body.splitType,
    splits: buildSplits(group, body),
    date: body.date,
    createdBy: userId,
  });
  return populateExpense(Expense.findById(expense._id));
}

async function updateExpense(group, expenseId, body) {
  const expense = await findInGroup(group, expenseId);
  assertNoFormerMembers(group, expense);
  Object.assign(expense, {
    description: body.description,
    amount: body.amount,
    paidBy: body.paidBy,
    splitType: body.splitType,
    splits: buildSplits(group, body),
    date: body.date || expense.date,
  });
  await expense.save();
  return populateExpense(Expense.findById(expense._id));
}

async function deleteExpense(group, expenseId) {
  const expense = await findInGroup(group, expenseId);
  assertNoFormerMembers(group, expense);
  await expense.deleteOne();
}

module.exports = { listExpenses, createExpense, updateExpense, deleteExpense, buildSplits };
