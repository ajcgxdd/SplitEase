/**
 * Turn an axios error into a human-readable message.
 * Server errors look like: { error: { message, details?: [{ path, message }] } }
 */
export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;

  // No response at all: server down, CORS, or network failure.
  if (err.isAxiosError && !err.response) {
    return 'Cannot reach server. Check your connection and try again.';
  }

  const apiError = err.response?.data?.error;
  if (apiError) {
    const details = Array.isArray(apiError.details) ? apiError.details : [];
    if (details.length > 0) {
      return details.map((d) => d.message).filter(Boolean).join('. ') || apiError.message || fallback;
    }
    if (apiError.message) return apiError.message;
  }

  return err.message && !err.isAxiosError ? err.message : fallback;
}

/**
 * Map server validation details to a { field: message } object for inline form errors.
 * Server paths look like "body.email"; the "body." prefix is stripped.
 */
export function getFieldErrors(err) {
  const details = err?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, d) => {
    const field = String(d.path || '').replace(/^body\./, '');
    if (field && !acc[field]) acc[field] = d.message;
    return acc;
  }, {});
}
