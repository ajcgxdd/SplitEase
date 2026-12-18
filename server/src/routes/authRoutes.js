const express = require('express');
const controller = require('../controllers/authController');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const schemas = require('../validators/authValidators');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.post('/register', validate({ body: schemas.register }), asyncHandler(controller.register));
router.post('/login', validate({ body: schemas.login }), asyncHandler(controller.login));
router.get('/me', requireAuth, controller.me);

module.exports = router;
