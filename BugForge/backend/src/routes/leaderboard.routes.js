import { Router } from 'express';
import { getLeaderboard } from '../controllers/leaderboard.controller.js';
import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';

const router = Router();

// Optional auth helper: attaches req.user if a valid token is provided, without blocking unauthenticated requests
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.id);
      if (user && !user.isBlocked) {
        req.user = { _id: user._id, name: user.name, role: user.role };
      }
    } catch {
      // Ignore token failure for public leaderboard view
    }
  }
  next();
};

router.get('/', optionalAuth, getLeaderboard);

export default router;
