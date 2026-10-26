import { Router } from 'express';
import { body } from 'express-validator';
import {
  getActiveRounds,
  getRoundDetails,
  submitRound2Patch,
  getMyPatches,
} from '../controllers/round.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { uploadScreenshot } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

const patchValidation = [
  body('eventId').isMongoId().withMessage('Valid eventId is required'),
  body('roundId').isMongoId().withMessage('Valid roundId is required'),
  body('issueId').trim().notEmpty().withMessage('Issue ID reference is required'),
  body('title').trim().notEmpty().withMessage('Patch title is required'),
  body('fixDescription').trim().notEmpty().withMessage('Fix description is required'),
  validate,
];

router.get('/', authenticate, getActiveRounds);
router.get('/my-patches', authenticate, getMyPatches);
router.get('/:id', authenticate, getRoundDetails);
router.post('/patch', authenticate, uploadScreenshot.single('evidence'), patchValidation, submitRound2Patch);

export default router;
