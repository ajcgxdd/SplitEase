const { z, objectId, paise, optionalDate, groupParams } = require('./common');

const createSettlement = z
  .object({
    from: objectId,
    to: objectId,
    amount: paise,
    note: z.string().trim().max(100, 'Note must be at most 100 characters').optional(),
    date: optionalDate,
  })
  .refine((s) => s.from !== s.to, { path: ['to'], message: 'Payer and receiver must be different people' });

const settlementParams = groupParams.extend({ settlementId: objectId });

module.exports = { groupParams, createSettlement, settlementParams };
