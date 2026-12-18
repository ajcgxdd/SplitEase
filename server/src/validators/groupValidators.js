const { z, objectId, groupParams } = require('./common');

const name = z.string().trim().min(1, 'Group name is required').max(60, 'Group name must be at most 60 characters');
const description = z.string().trim().max(200, 'Description must be at most 200 characters');

const createGroup = z.object({ name, description: description.optional() });

const updateGroup = z
  .object({ name: name.optional(), description: description.optional() })
  .refine((v) => v.name !== undefined || v.description !== undefined, 'Provide a name or description to update');

const addMember = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

const memberParams = groupParams.extend({ userId: objectId });

module.exports = { groupParams, createGroup, updateGroup, addMember, memberParams };
