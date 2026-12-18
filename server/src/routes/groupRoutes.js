const express = require('express');
const controller = require('../controllers/groupController');
const validate = require('../middleware/validate');
const loadGroup = require('../middleware/loadGroup');
const { requireAuth } = require('../middleware/auth');
const schemas = require('../validators/groupValidators');
const asyncHandler = require('../utils/asyncHandler');
const expenseRoutes = require('./expenseRoutes');
const settlementRoutes = require('./settlementRoutes');

const router = express.Router();
const withGroup = [validate({ params: schemas.groupParams }), loadGroup];

router.use(requireAuth);

router
  .route('/')
  .get(asyncHandler(controller.list))
  .post(validate({ body: schemas.createGroup }), asyncHandler(controller.create));

router
  .route('/:groupId')
  .get(withGroup, controller.get)
  .patch(withGroup, validate({ body: schemas.updateGroup }), asyncHandler(controller.update))
  .delete(withGroup, asyncHandler(controller.remove));

router.post('/:groupId/members', withGroup, validate({ body: schemas.addMember }), asyncHandler(controller.addMember));
router.delete(
  '/:groupId/members/:userId',
  validate({ params: schemas.memberParams }),
  loadGroup,
  asyncHandler(controller.removeMember)
);

router.get('/:groupId/balances', withGroup, asyncHandler(controller.balances));

router.use('/:groupId/expenses', withGroup, expenseRoutes);
router.use('/:groupId/settlements', withGroup, settlementRoutes);

module.exports = router;
