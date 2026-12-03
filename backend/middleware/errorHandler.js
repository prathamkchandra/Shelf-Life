/**
 * Central error boundary for the API. Translates known Mongoose failures into
 * predictable 4xx responses and hides internals behind a generic 500.
 */
export function notFoundHandler(req, res) {
  return res.status(404).json({
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
}

export function errorHandler(err, req, res, next) {
  // If a response already started, defer to Express' default handler.
  if (res.headersSent) return next(err);

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((error) => ({
      field: error.path,
      message: error.message,
    }));

    return res.status(400).json({
      message: 'Validation failed',
      details,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      message:
        err.path === '_id' ? 'Invalid item ID format' : `Invalid value for ${err.path}`,
      field: err.path,
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must be valid JSON' });
  }

  const statusCode =
    Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;

  if (statusCode >= 500) {
    // Keep test output clean, but never swallow real server failures.
    if (process.env.NODE_ENV !== 'test') {
      console.error('[ShelfLife API]', err);
    }
    return res.status(statusCode).json({ message: 'Internal server error' });
  }

  return res.status(statusCode).json({ message: err.message || 'Request failed' });
}
