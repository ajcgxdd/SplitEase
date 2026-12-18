const Group = require('../models/Group');
const User = require('../models/User');
const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');
const ApiError = require('../utils/ApiError');
const { computeBalances, suggestSettlements } = require('./balanceService');

const USER_FIELDS = 'name email';

/** Loads a group and checks the user belongs to it. */
async function getGroupForMember(groupId, userId) {
  const group = await Group.findById(groupId).populate('members', USER_FIELDS);
  if (!group) throw ApiError.notFound('Group not found');
  if (!group.hasMember(userId)) throw ApiError.forbidden('You are not a member of this group');
  return group;
}

function listGroups(userId) {
  return Group.find({ members: userId }).sort({ updatedAt: -1 }).populate('members', USER_FIELDS);
}

async function createGroup(userId, { name, description }) {
  const group = await Group.create({ name, description, createdBy: userId, members: [userId] });
  return group.populate('members', USER_FIELDS);
}

async function updateGroup(group, updates) {
  Object.assign(group, updates);
  await group.save();
  return group;
}

async function deleteGroup(group, userId) {
  if (String(group.createdBy) !== String(userId)) {
    throw ApiError.forbidden('Only the group creator can delete this group');
  }
  await Promise.all([Expense.deleteMany({ group: group._id }), Settlement.deleteMany({ group: group._id })]);
  await group.deleteOne();
}

async function addMember(group, email) {
  const user = await User.findOne({ email });
  if (!user) throw ApiError.notFound('No registered user with that email. Ask them to sign up first.');
  if (group.hasMember(user._id)) throw ApiError.conflict(`${user.name} is already a member of this group`);

  group.members.push(user._id);
  await group.save();
  return group.populate('members', USER_FIELDS);
}

/**
 * The creator can remove anyone except themselves; other members can only remove themselves (leave).
 * A member can only be removed once their balance is zero, so no debt is lost.
 */
async function removeMember(group, memberId, requesterId) {
  const isCreator = String(group.createdBy) === String(requesterId);
  const isSelf = String(memberId) === String(requesterId);

  if (!group.hasMember(memberId)) throw ApiError.notFound('That user is not a member of this group');
  if (String(memberId) === String(group.createdBy)) {
    throw ApiError.badRequest('The group creator cannot be removed');
  }
  if (!isCreator && !isSelf) throw ApiError.forbidden('Only the group creator can remove other members');

  const { balances } = await getBalances(group);
  const memberBalance = balances.find((b) => String(b.user.id) === String(memberId));
  if (memberBalance && memberBalance.net !== 0) {
    throw ApiError.conflict('This member still has an unsettled balance. Settle up before removing them.');
  }

  group.members = group.members.filter((m) => String(m._id) !== String(memberId));
  await group.save();
  return group.populate('members', USER_FIELDS);
}

/**
 * Balances for every current member, plus any former member who still has a non-zero
 * balance (possible if an old expense involving them is edited), so money never disappears.
 */
async function getBalances(group) {
  const [expenses, settlements] = await Promise.all([
    Expense.find({ group: group._id }).select('paidBy amount splits').lean(),
    Settlement.find({ group: group._id }).select('from to amount').lean(),
  ]);

  const memberIds = group.members.map((m) => String(m._id));
  const balanceMap = computeBalances(memberIds, expenses, settlements);

  const relevantIds = [...balanceMap.keys()].filter((id) => memberIds.includes(id) || balanceMap.get(id).net !== 0);
  const users = await User.find({ _id: { $in: relevantIds } }).select(USER_FIELDS);
  const userById = new Map(users.map((u) => [String(u._id), u.toJSON()]));

  const balances = relevantIds
    .filter((id) => userById.has(id))
    .map((id) => ({ user: userById.get(id), isMember: memberIds.includes(id), ...balanceMap.get(id) }))
    .sort((a, b) => b.net - a.net);

  const suggestedSettlements = suggestSettlements(balanceMap).map((p) => ({
    from: userById.get(p.from),
    to: userById.get(p.to),
    amount: p.amount,
  }));

  return { balances, suggestedSettlements };
}

module.exports = {
  USER_FIELDS,
  getGroupForMember,
  listGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  addMember,
  removeMember,
  getBalances,
};
