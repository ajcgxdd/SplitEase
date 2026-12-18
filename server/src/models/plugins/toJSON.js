/**
 * Mongoose plugin: expose `id` instead of `_id`, drop `__v`,
 * and strip any field marked `private: true` in the schema (e.g. password hash).
 */
module.exports = function toJSONPlugin(schema) {
  const privatePaths = Object.keys(schema.paths).filter((p) => schema.paths[p].options.private);

  schema.set('toJSON', {
    virtuals: true,
    versionKey: false,
    transform(doc, ret) {
      delete ret._id;
      privatePaths.forEach((p) => delete ret[p]);
      return ret;
    },
  });
};
