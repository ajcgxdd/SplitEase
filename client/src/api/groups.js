import api from './client';

export async function listGroups() {
  const { data } = await api.get('/groups');
  return data.groups;
}

export async function createGroup({ name, description }) {
  const { data } = await api.post('/groups', { name, description });
  return data.group;
}

export async function getGroup(groupId) {
  const { data } = await api.get(`/groups/${groupId}`);
  return data.group;
}

export async function updateGroup(groupId, changes) {
  const { data } = await api.patch(`/groups/${groupId}`, changes);
  return data.group;
}

export async function deleteGroup(groupId) {
  await api.delete(`/groups/${groupId}`);
}

export async function addMember(groupId, email) {
  const { data } = await api.post(`/groups/${groupId}/members`, { email });
  return data.group;
}

export async function removeMember(groupId, userId) {
  const { data } = await api.delete(`/groups/${groupId}/members/${userId}`);
  return data.group;
}

export async function getBalances(groupId) {
  const { data } = await api.get(`/groups/${groupId}/balances`);
  return data; // { balances, suggestedSettlements }
}
