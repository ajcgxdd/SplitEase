const Settlement = require('../models/Settlement');
const ApiError = require('../utils/ApiError');
const { USER_FIELDS } = require('./groupService');

function populateSettlement(query) {
  return query.populate('from', USER_FIELDS).populate('to', USER_FIELDS);
}

function listSettlements(group) {
  return populateSettlement(Settlement.find({ group: group._id }).sort({ date: -1, createdAt: -1 }));
}

async function createSettlement(group, userId, { from, to, amount, note, date }) {
  if (!group.hasMember(from) || !group.hasMember(to)) {
    throw ApiError.badRequest('Both people in a settlement must be members of this group');
  }
  const settlement = await Settlement.create({ group: group._id, from, to, amount, note, date, createdBy: userId });
  return populateSettlement(Settlement.findById(settlement._id));
}

async function deleteSettlement(group, settlementId) {
  const settlement = await Settlement.findOne({ _id: settlementId, group: group._id });
  if (!settlement) throw ApiError.notFound('Settlement not found');
  // Same rule as expenses: don't re-open the balance of someone who has left.
  if (!group.hasMember(settlement.from) || !group.hasMember(settlement.to)) {
    throw ApiError.conflict('This payment involves someone who has left the group, so it can no longer be deleted');
  }
  await settlement.deleteOne();
}

module.exports = { listSettlements, createSettlement, deleteSettlement };
