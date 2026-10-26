import { Router } from 'express';
import { body } from 'express-validator';
import { submitBugReport, getMyBugReports, getBugReportById } from '../controllers/bug.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { uploadScreenshot } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

const bugSubmissionValidation = [
  body('eventId').isMongoId().withMessage('Valid eventId is required'),
  body('roundId').isMongoId().withMessage('Valid roundId is required'),
  body('title').trim().notEmpty().withMessage('Bug title is required').isLength({ max: 200 }),
  body('category').notEmpty().withMessage('Category is required'),
  body('severity')
    .isIn(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'])
    .withMessage('Severity must be one of: CRITICAL, HIGH, MEDIUM, LOW, INFO'),
  body('targetUrl').trim().notEmpty().withMessage('Target URL or endpoint is required'),
  body('stepsToReproduce').trim().notEmpty().withMessage('Steps to reproduce are required'),
  body('expectedResult').trim().notEmpty().withMessage('Expected result is required'),
  body('actualResult').trim().notEmpty().withMessage('Actual result is required'),
  validate,
];

router.post('/', authenticate, uploadScreenshot.single('screenshot'), bugSubmissionValidation, submitBugReport);
router.get('/my', authenticate, getMyBugReports);
router.get('/:id', authenticate, getBugReportById);

export default router;
