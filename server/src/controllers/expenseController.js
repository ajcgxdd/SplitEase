const expenseService = require('../services/expenseService');

async function list(req, res) {
  const expenses = await expenseService.listExpenses(req.group);
  res.json({ expenses });
}

async function create(req, res) {
  const expense = await expenseService.createExpense(req.group, req.user._id, req.body);
  res.status(201).json({ expense });
}

async function update(req, res) {
  const expense = await expenseService.updateExpense(req.group, req.params.expenseId, req.body);
  res.json({ expense });
}

async function remove(req, res) {
  await expenseService.deleteExpense(req.group, req.params.expenseId);
  res.status(204).end();
}

module.exports = { list, create, update, remove };
