import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';
import { sendError } from '../utils/response.js';
import { isDbConnected } from '../config/db.js';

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

    // If database is disconnected (e.g. during local tests or network drop), safely fall back to verified JWT claims
    if (!isDbConnected()) {
      req.user = {
        _id: decoded.id,
        id: String(decoded.id),
        email: decoded.email,
        role: decoded.role || 'STUDENT',
        name: decoded.name || 'Participant',
      };
      return next();
    }

    // Lookup user in database when connected
    const user = await User.findById(decoded.id).select('+password');

    if (!user) {
      return sendError(res, 'User associated with this token no longer exists.', 401);
    }

    if (user.isBlocked) {
      return sendError(res, 'Your account has been suspended by an administrator.', 403);
    }

    // Attach user to request object with profile and team association (without sensitive password)
    req.user = {
      _id: user._id,
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      college: user.college,
      department: user.department,
      rollNumber: user.rollNumber,
      phone: user.phone,
      registrationId: user.registrationId || '',
      registrationType: user.registrationType || '',
      teamName: user.teamName || '',
      isTeamLeader: Boolean(user.isTeamLeader),
      teammate: user.teammate || {},
    };

    next();
  } catch (error) {
    console.error('[Auth Middleware] Internal error:', error.message);
    return sendError(res, 'Authentication failure.', 500);
  }
};

export default authenticate;
