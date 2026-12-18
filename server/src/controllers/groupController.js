const groupService = require('../services/groupService');

async function list(req, res) {
  const groups = await groupService.listGroups(req.user._id);
  res.json({ groups });
}

async function create(req, res) {
  const group = await groupService.createGroup(req.user._id, req.body);
  res.status(201).json({ group });
}

function get(req, res) {
  res.json({ group: req.group });
}

async function update(req, res) {
  const group = await groupService.updateGroup(req.group, req.body);
  res.json({ group });
}

async function remove(req, res) {
  await groupService.deleteGroup(req.group, req.user._id);
  res.status(204).end();
}

async function addMember(req, res) {
  const group = await groupService.addMember(req.group, req.body.email);
  res.status(201).json({ group });
}

async function removeMember(req, res) {
  const group = await groupService.removeMember(req.group, req.params.userId, req.user._id);
  res.json({ group });
}

async function balances(req, res) {
  const result = await groupService.getBalances(req.group);
  res.json(result);
}

module.exports = { list, create, get, update, remove, addMember, removeMember, balances };
