import { Router } from 'express';
import { getDashboard, getParticipationStatus } from '../controllers/student.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/dashboard', authenticate, getDashboard);
router.get('/status', authenticate, getParticipationStatus);

export default router;
