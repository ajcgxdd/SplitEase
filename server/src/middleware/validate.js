const ApiError = require('../utils/ApiError');

/**
 * Validates req.body / req.params / req.query against Zod schemas.
 * Parsed (trimmed, coerced) values replace the originals.
 * Usage: validate({ body: schema, params: schema })
 */
const validate = (schemas) => (req, res, next) => {
  const details = [];

  for (const key of ['params', 'query', 'body']) {
    if (!schemas[key]) continue;
    const result = schemas[key].safeParse(req[key] ?? {});
    if (result.success) {
      if (key === 'query') {
        // req.query is a getter in Express; mutate instead of reassigning
        Object.assign(req.query, result.data);
      } else {
        req[key] = result.data;
      }
    } else {
      result.error.issues.forEach((issue) => {
        details.push({ path: [key, ...issue.path].join('.'), message: issue.message });
      });
    }
  }

  if (details.length) return next(ApiError.badRequest('Validation failed', details));
  return next();
};

module.exports = validate;
