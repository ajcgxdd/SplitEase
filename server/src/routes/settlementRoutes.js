const express = require('express');
const controller = require('../controllers/settlementController');
const validate = require('../middleware/validate');
const schemas = require('../validators/settlementValidators');
const asyncHandler = require('../utils/asyncHandler');

// Mounted at /groups/:groupId/settlements after loadGroup has set req.group.
const router = express.Router({ mergeParams: true });

router
  .route('/')
  .get(asyncHandler(controller.list))
  .post(validate({ body: schemas.createSettlement }), asyncHandler(controller.create));

router.delete('/:settlementId', validate({ params: schemas.settlementParams }), asyncHandler(controller.remove));

module.exports = router;
