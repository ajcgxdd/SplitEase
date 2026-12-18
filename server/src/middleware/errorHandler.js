const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/** Converts known library errors into ApiErrors so the client always gets a clean shape. */
function normalize(err) {
  if (err instanceof ApiError) return err;

  if (err instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`Invalid value for ${err.path}`);
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    return ApiError.badRequest('Validation failed', details);
  }
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return ApiError.conflict(`A record with this ${field} already exists`);
  }
  if (err && err.type === 'entity.parse.failed') {
    return ApiError.badRequest('Malformed JSON in request body');
  }
  if (err && err.type === 'entity.too.large') {
    return new ApiError(413, 'Request body too large');
  }

  const internal = new ApiError(500, 'Something went wrong. Please try again.');
  internal.original = err;
  return internal;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const apiError = normalize(err);

  if (apiError.statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(apiError.original || err);
  }

  const body = { error: { message: apiError.message } };
  if (apiError.details) body.error.details = apiError.details;
  res.status(apiError.statusCode).json(body);
}

module.exports = { notFound, errorHandler };
