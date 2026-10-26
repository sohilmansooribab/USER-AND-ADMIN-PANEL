import { Router } from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import {
  register,
  login,
  getMe,
  updateProfile,
  activate,
  verifyRegistration,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

// Rate limiter for auth endpoints (prevent brute-force attacks)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 requests per IP per window
  message: {
    success: false,
    message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Registration validation rules
const registerValidation = [
  body('name').trim().notEmpty().withMessage('Full name is required').isLength({ max: 100 }).withMessage('Name too long'),
  body('email').trim().isEmail().withMessage('Valid college/personal email address is required').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),
  body('college').optional().trim(),
  body('department').optional().trim(),
  body('rollNumber').optional().trim(),
  validate,
];

// Login validation rules
const loginValidation = [
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
];

// Account Activation validation rules
const activateValidation = [
  body('registrationId')
    .trim()
    .notEmpty()
    .withMessage('Registration ID is required')
    .matches(/^REG-[A-Z0-9-]+$/i)
    .withMessage('Registration ID must be in valid format (e.g., REG-847291-A4F2)'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Valid college email address is required')
    .normalizeEmail(),
  body('studentNumber')
    .trim()
    .notEmpty()
    .withMessage('Student number is required'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  validate,
];

// Registration status verification validation rules
const verifyRegValidation = [
  body('registrationId')
    .trim()
    .notEmpty()
    .withMessage('Registration ID is required'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Valid college email address is required')
    .normalizeEmail(),
  body('studentNumber')
    .trim()
    .notEmpty()
    .withMessage('Student number is required'),
  validate,
];

// Public Authentication & Activation Routes
router.post('/register', authLimiter, registerValidation, register);
router.post('/activate', authLimiter, activateValidation, activate);
router.post('/verify-registration', authLimiter, verifyRegValidation, verifyRegistration);
router.post('/login', authLimiter, loginValidation, login);

// Authenticated User Routes
router.get('/me', authenticate, getMe);
router.patch('/me', authenticate, updateProfile);

export default router;
