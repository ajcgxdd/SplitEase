const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

// Money is integer paise. Upper bound (₹1 crore) guards against typos / overflow.
const MAX_AMOUNT = 1_000_000_000;
const paise = z
  .number({ error: 'Amount must be a number' })
  .int('Amount must be a whole number of paise')
  .positive('Amount must be greater than zero')
  .max(MAX_AMOUNT, 'Amount is too large');

const optionalDate = z.coerce
  .date({ error: 'Invalid date' })
  .refine((d) => d.getTime() <= Date.now() + 24 * 60 * 60 * 1000, 'Date cannot be in the future')
  .optional();

const groupParams = z.object({ groupId: objectId });

module.exports = { z, objectId, paise, optionalDate, groupParams, MAX_AMOUNT };
