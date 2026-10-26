import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';
import { sendError } from '../utils/response.js';

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 'Access denied. No authorization token provided.', 401);
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
      return sendError(res, 'Access denied. Malformed authorization header.', 401);
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return sendError(res, 'Session expired. Please log in again.', 401);
      }
      return sendError(res, 'Invalid authorization token.', 401);
    }

    // Lookup user in database
    const user = await User.findById(decoded.id).select('+password');

    if (!user) {
      return sendError(res, 'User associated with this token no longer exists.', 401);
    }

    if (user.isBlocked) {
      return sendError(res, 'Your account has been suspended by an administrator.', 403);
    }

    // Attach user to request object (without sensitive password)
    req.user = {
      _id: user._id,
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      college: user.college,
    };

    next();
  } catch (error) {
    console.error('[Auth Middleware] Internal error:', error.message);
    return sendError(res, 'Authentication failure.', 500);
  }
};

export default authenticate;
