import api from './client';

export async function listExpenses(groupId) {
  const { data } = await api.get(`/groups/${groupId}/expenses`);
  return data.expenses;
}

export async function createExpense(groupId, payload) {
  const { data } = await api.post(`/groups/${groupId}/expenses`, payload);
  return data.expense;
}

export async function updateExpense(groupId, expenseId, payload) {
  const { data } = await api.put(`/groups/${groupId}/expenses/${expenseId}`, payload);
  return data.expense;
}

export async function deleteExpense(groupId, expenseId) {
  await api.delete(`/groups/${groupId}/expenses/${expenseId}`);
}
