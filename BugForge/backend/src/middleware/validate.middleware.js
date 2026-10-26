import { validationResult } from 'express-validator';
import { sendError } from '../utils/response.js';

/**
 * Validates request inputs against express-validator rules
 * Returns HTTP 400 with structured validation errors if invalid
 */
export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
      value: err.value,
    }));

    return sendError(res, 'Validation failed. Please correct the highlighted fields.', 400, formattedErrors);
  }
  next();
};

export default validate;
