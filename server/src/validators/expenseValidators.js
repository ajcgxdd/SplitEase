const { z, objectId, paise, optionalDate, groupParams } = require('./common');

const unique = (ids) => new Set(ids).size === ids.length;

/**
 * Shape-level validation only. Rules that need the database
 * (e.g. "paidBy must be a group member") live in expenseService.
 */
const expenseBody = z
  .object({
    description: z.string().trim().min(1, 'Description is required').max(100, 'Description must be at most 100 characters'),
    amount: paise,
    paidBy: objectId,
    splitType: z.enum(['equal', 'exact'], { error: "splitType must be 'equal' or 'exact'" }),
    participants: z.array(objectId).min(1, 'Choose at least one participant').optional(),
    splits: z
      .array(
        z.object({
          user: objectId,
          amount: z.number().int('Split amounts must be whole paise').min(0, 'Split amounts cannot be negative'),
        })
      )
      .min(1, 'Provide at least one split')
      .optional(),
    date: optionalDate,
  })
  .superRefine((body, ctx) => {
    if (body.splitType === 'equal') {
      if (!body.participants) {
        ctx.addIssue({ code: 'custom', path: ['participants'], message: 'Participants are required for an equal split' });
      } else if (!unique(body.participants)) {
        ctx.addIssue({ code: 'custom', path: ['participants'], message: 'Participants must be unique' });
      }
    }

    if (body.splitType === 'exact') {
      if (!body.splits) {
        ctx.addIssue({ code: 'custom', path: ['splits'], message: 'Splits are required for an exact split' });
        return;
      }
      if (!unique(body.splits.map((s) => s.user))) {
        ctx.addIssue({ code: 'custom', path: ['splits'], message: 'Each member can appear only once in splits' });
      }
      const total = body.splits.reduce((sum, s) => sum + s.amount, 0);
      if (total !== body.amount) {
        ctx.addIssue({
          code: 'custom',
          path: ['splits'],
          message: `Splits add up to ${total} but the expense amount is ${body.amount}`,
        });
      }
    }
  });

const expenseParams = groupParams.extend({ expenseId: objectId });

module.exports = { groupParams, expenseBody, expenseParams };
