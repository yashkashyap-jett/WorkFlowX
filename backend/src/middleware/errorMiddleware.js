const { sendError } = require('../utils/response');

function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, next) {
  // Handle known MySQL constraint errors cleanly without leaking internal SQL details
  if (err && err.code) {
    if (err.code === 'ER_DUP_ENTRY') {
      return sendError(res, {
        statusCode: 409,
        message: 'A record with the same unique value already exists.',
      });
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
      return sendError(res, {
        statusCode: 400,
        message: 'Referenced record does not exist.',
      });
    }
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
      return sendError(res, {
        statusCode: 409,
        message: 'Record cannot be deleted because it is referenced by existing records.',
      });
    }
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[Error]', err);
  }

  return sendError(res, {
    statusCode,
    message,
    errors: err.errors || null,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};

