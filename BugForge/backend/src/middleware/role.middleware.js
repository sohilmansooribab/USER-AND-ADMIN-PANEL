import { sendError } from '../utils/response.js';

/**
 * Restricts access to users having at least one of the specified roles
 */
export const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'Authentication required before verifying role.', 401);
    }

    if (!roles.includes(req.user.role)) {
      return sendError(
        res,
        `Forbidden. Access requires one of the following roles: [${roles.join(', ')}]. Your current role is: ${req.user.role}.`,
        403
      );
    }

    next();
  };
};

/**
 * Convenience middleware for admin-only routes
 */
export const requireAdmin = requireRole('ADMIN');

/**
 * Convenience middleware for student-only routes
 */
export const requireStudent = requireRole('STUDENT');
