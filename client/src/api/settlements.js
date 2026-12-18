import api from './client';

export async function listSettlements(groupId) {
  const { data } = await api.get(`/groups/${groupId}/settlements`);
  return data.settlements;
}

export async function createSettlement(groupId, payload) {
  const { data } = await api.post(`/groups/${groupId}/settlements`, payload);
  return data.settlement;
}

export async function deleteSettlement(groupId, settlementId) {
  await api.delete(`/groups/${groupId}/settlements/${settlementId}`);
}
