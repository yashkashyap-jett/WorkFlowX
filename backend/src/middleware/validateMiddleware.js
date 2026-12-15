const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
    }));
    return next(new AppError(errors[0]?.message || 'Validation failed.', 400, errors));
  }
  return next();
}

module.exports = validateRequest;

