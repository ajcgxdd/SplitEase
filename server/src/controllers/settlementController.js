const settlementService = require('../services/settlementService');

async function list(req, res) {
  const settlements = await settlementService.listSettlements(req.group);
  res.json({ settlements });
}

async function create(req, res) {
  const settlement = await settlementService.createSettlement(req.group, req.user._id, req.body);
  res.status(201).json({ settlement });
}

async function remove(req, res) {
  await settlementService.deleteSettlement(req.group, req.params.settlementId);
  res.status(204).end();
}

module.exports = { list, create, remove };
