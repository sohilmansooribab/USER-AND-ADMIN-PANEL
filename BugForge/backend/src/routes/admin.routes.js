import { Router } from 'express';
import { body } from 'express-validator';
import {
  getDashboardStats,
  getStudents,
  getStudentById,
  createEvent,
  updateEvent,
  getEvents,
  createRound,
  updateRound,
  getAllBugReports,
  reviewBugReport,
  getAllSubmissions,
  reviewSubmission,
  getRegistrations,
  exportSubmissionsCsv,
} from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

// Strictly enforce Admin role on ALL admin routes
router.use(authenticate, requireAdmin);

// Dashboard
router.get('/dashboard', getDashboardStats);

// Students Management
router.get('/students', getStudents);
router.get('/students/:id', getStudentById);

// Verified Registrations from Event Registration System
router.get('/registrations', getRegistrations);

// Events Management
router.get('/events', getEvents);
router.post(
  '/events',
  [body('name').trim().notEmpty().withMessage('Event name is required'), validate],
  createEvent
);
router.patch('/events/:id', updateEvent);

// Rounds Management
router.post(
  '/rounds',
  [
    body('eventId').isMongoId().withMessage('Valid eventId is required'),
    body('roundNumber').isInt({ min: 1, max: 2 }).withMessage('roundNumber must be 1 or 2'),
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('deadline').isISO8601().withMessage('Valid ISO deadline date is required'),
    validate,
  ],
  createRound
);
router.patch('/rounds/:id', updateRound);

// Round 1 Bug Submissions & Reviews
router.get('/bugs', getAllBugReports);
router.patch(
  '/bugs/:id/review',
  [
    body('status')
      .isIn(['PENDING', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'DUPLICATE'])
      .withMessage('Valid status required'),
    body('awardedPoints').optional().isInt({ min: 0 }).withMessage('Awarded points must be non-negative integer'),
    body('adminFeedback').optional().trim(),
    validate,
  ],
  reviewBugReport
);

// Round 2 Patch Submissions & Reviews
router.get('/submissions', getAllSubmissions);
router.patch(
  '/submissions/:id/review',
  [
    body('status')
      .isIn(['PENDING', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED'])
      .withMessage('Valid status required: PENDING, UNDER_REVIEW, ACCEPTED, REJECTED'),
    body('awardedPoints').optional().isInt({ min: 0 }).withMessage('Awarded points must be non-negative integer'),
    body('adminFeedback').optional().trim(),
    validate,
  ],
  reviewSubmission
);

// CSV Export (Bug Reports or Round 2 Patches)
router.get('/export/csv', exportSubmissionsCsv);

export default router;
