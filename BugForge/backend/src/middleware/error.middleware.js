import { sendError } from '../utils/response.js';

/**
 * 404 Route Not Found Handler
 */
export const notFoundHandler = (req, res, next) => {
  return sendError(res, `Route not found: [${req.method}] ${req.originalUrl}`, 404);
};

/**
 * Centralized Application Error Handler
 */
export const errorHandler = (err, req, res, next) => {
  console.error('[Unhandled Error]', {
    message: err.message,
    name: err.name,
    code: err.code,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  // Handle Multer upload errors
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 'File too large. Maximum allowed size is 5MB.', 400);
    }
    return sendError(res, `File upload error: ${err.message}`, 400);
  }

  // Handle Mongoose duplicate key error (e.g. duplicate email)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return sendError(res, `A record with this ${field} already exists.`, 409);
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, 'Validation failed.', 400, errors);
  }

  // Handle Mongoose CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    return sendError(res, `Invalid resource identifier format for '${err.path}'.`, 400);
  }

  // Handle JSON parse syntax errors in body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, 'Malformed JSON payload in request body.', 400);
  }

  const statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  const message = process.env.NODE_ENV === 'production' && statusCode === 500
    ? 'Internal Server Error. Please contact event administrators.'
    : err.message || 'Internal Server Error';

  return sendError(res, message, statusCode);
};
