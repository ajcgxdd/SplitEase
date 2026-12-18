const asyncHandler = require('../utils/asyncHandler');
const { getGroupForMember } = require('../services/groupService');

/** For /groups/:groupId/* routes: loads the group and enforces membership. Sets req.group. */
const loadGroup = asyncHandler(async (req, res, next) => {
  req.group = await getGroupForMember(req.params.groupId, req.user._id);
  next();
});

module.exports = loadGroup;
