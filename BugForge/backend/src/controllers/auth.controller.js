import User from '../models/User.js';
import { generateToken } from '../utils/jwt.js';
import { sendSuccess, sendError } from '../utils/response.js';

/**
 * Public User Registration
 * Note: Always registers with role 'STUDENT'. Client-supplied roles are strictly ignored.
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password, college, department, yearOfStudy, rollNumber, phone, githubUsername } = req.body;

    // Check for existing user
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return sendError(res, 'An account with this email address already exists.', 409);
    }

    // Explicitly enforce STUDENT role for public registrations
    const user = new User({
      name,
      email: email.toLowerCase().trim(),
      password,
      role: 'STUDENT',
      college: college || '',
      department: department || '',
      yearOfStudy: yearOfStudy || '',
      rollNumber: rollNumber || '',
      phone: phone || '',
      githubUsername: githubUsername || '',
    });

    await user.save();

    const token = generateToken({
      id: user._id,
      email: user.email,
      role: user.role,
    });

    return sendSuccess(
      res,
      'Registration successful. Welcome to BugForge!',
      {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          college: user.college,
          department: user.department,
          yearOfStudy: user.yearOfStudy,
          rollNumber: user.rollNumber,
          phone: user.phone,
          githubUsername: user.githubUsername,
          createdAt: user.createdAt,
        },
        token,
      },
      201
    );
  } catch (error) {
    next(error);
  }
};

/**
 * User Login
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    if (user.isBlocked) {
      return sendError(res, 'This account has been suspended by an administrator.', 403);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    const token = generateToken({
      id: user._id,
      email: user.email,
      role: user.role,
    });

    return sendSuccess(res, 'Login successful.', {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        college: user.college,
        department: user.department,
        yearOfStudy: user.yearOfStudy,
        rollNumber: user.rollNumber,
        phone: user.phone,
        githubUsername: user.githubUsername,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
      },
      token,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Authenticated User Profile
 */
export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 'User profile not found.', 404);
    }

    return sendSuccess(res, 'User profile retrieved.', { user });
  } catch (error) {
    next(error);
  }
};

/**
 * Update Authenticated User Profile
 */
export const updateProfile = async (req, res, next) => {
  try {
    const allowedFields = [
      'name',
      'college',
      'department',
      'yearOfStudy',
      'rollNumber',
      'phone',
      'bio',
      'githubUsername',
      'avatarUrl',
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true });

    return sendSuccess(res, 'Profile updated successfully.', { user });
  } catch (error) {
    next(error);
  }
};
