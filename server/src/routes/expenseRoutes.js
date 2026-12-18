const express = require('express');
const controller = require('../controllers/expenseController');
const validate = require('../middleware/validate');
const schemas = require('../validators/expenseValidators');
const asyncHandler = require('../utils/asyncHandler');

// Mounted at /groups/:groupId/expenses after loadGroup has set req.group.
const router = express.Router({ mergeParams: true });

router
  .route('/')
  .get(asyncHandler(controller.list))
  .post(validate({ body: schemas.expenseBody }), asyncHandler(controller.create));

router
  .route('/:expenseId')
  .put(validate({ params: schemas.expenseParams, body: schemas.expenseBody }), asyncHandler(controller.update))
  .delete(validate({ params: schemas.expenseParams }), asyncHandler(controller.remove));

module.exports = router;
