import User from '../models/User.js';
import { generateToken } from '../utils/jwt.js';
import { sendSuccess, sendError } from '../utils/response.js';
import {
  verifyParticipantRegistration,
  findRegistrationByEmail,
  findRegistrationById,
} from '../services/registration.service.js';

/**
 * Public User Registration
 * Note: Always registers with role 'STUDENT'. Client-supplied roles are strictly ignored.
 * If user's email matches a confirmed registration, registration fields are automatically linked.
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password, college, department, yearOfStudy, rollNumber, phone, githubUsername } = req.body;
    const cleanEmail = email.toLowerCase().trim();

    // Check for existing user
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return sendError(res, 'An account with this email address already exists.', 409);
    }

    // Check if matching confirmed event registration exists
    let registrationDetails = {};
    try {
      const reg = await findRegistrationByEmail(cleanEmail);
      if (reg) {
        const member = reg.members.find((m) => m.collegeEmail.toLowerCase() === cleanEmail);
        const teammate =
          reg.registrationType === 'team'
            ? reg.members.find((m) => m.collegeEmail.toLowerCase() !== cleanEmail)
            : null;

        registrationDetails = {
          registrationId: reg.registrationId,
          registrationType: reg.registrationType,
          teamName: reg.teamName,
          isTeamLeader: member ? member.isLeader : false,
          residence: member ? member.residence || '' : '',
          gender: member ? member.gender || '' : '',
          rollNumber: rollNumber || (member ? member.studentNumber : ''),
          department: department || (member ? member.branch : ''),
          phone: phone || (member ? member.phone : ''),
          college: college || 'AKGEC',
          teammate: teammate
            ? {
                name: teammate.fullName,
                email: teammate.collegeEmail,
                studentNumber: teammate.studentNumber,
              }
            : {},
        };
      }
    } catch {
      // If registration lookup fails (e.g. separate DB not configured), proceed with standard registration
    }

    // Explicitly enforce STUDENT role for public registrations
    const user = new User({
      name,
      email: cleanEmail,
      password,
      role: 'STUDENT',
      college: registrationDetails.college || college || '',
      department: registrationDetails.department || department || '',
      yearOfStudy: yearOfStudy || '',
      rollNumber: registrationDetails.rollNumber || rollNumber || '',
      phone: registrationDetails.phone || phone || '',
      githubUsername: githubUsername || '',
      registrationId: registrationDetails.registrationId || '',
      registrationType: registrationDetails.registrationType || '',
      teamName: registrationDetails.teamName || '',
      isTeamLeader: registrationDetails.isTeamLeader || false,
      teammate: registrationDetails.teammate || {},
      residence: registrationDetails.residence || '',
      gender: registrationDetails.gender || '',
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
          registrationId: user.registrationId,
          registrationType: user.registrationType,
          teamName: user.teamName,
          isTeamLeader: user.isTeamLeader,
          teammate: user.teammate,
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
 * Secure Student Account Activation for Verified Registrations
 * Allows verified solo and team participants to activate their BugForge Student account
 * and set their secure password using their official registration credentials.
 * Does NOT trust client flags; verifies against confirmed database records.
 * POST /api/auth/activate
 */
export const activate = async (req, res, next) => {
  try {
    const { registrationId, email, studentNumber, password } = req.body;
    const cleanEmail = (email || '').toLowerCase().trim();
    const cleanStudentNumber = (studentNumber || '').trim();
    const cleanRegId = (registrationId || '').trim().toUpperCase();

    // 1. Check if user with this email is already activated in BugForge
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return sendError(
        res,
        'An account for this college email is already activated. Please log in directly with your password.',
        409
      );
    }

    // 2. Authoritatively verify participant credentials against confirmed registration
    const verification = await verifyParticipantRegistration({
      registrationId: cleanRegId,
      email: cleanEmail,
      studentNumber: cleanStudentNumber,
    });

    if (!verification.verified) {
      return sendError(res, verification.message, 400);
    }

    const { member, registration, teammate } = verification;

    // 3. Create active BugForge Student account with authoritative details
    const newUser = new User({
      name: member.fullName,
      email: cleanEmail,
      password, // Password selected securely by the student, hashed via User pre-save hook
      role: 'STUDENT',
      college: 'AKGEC',
      department: member.branch || '',
      rollNumber: member.studentNumber || cleanStudentNumber,
      phone: member.phone || '',
      registrationId: registration.registrationId,
      registrationType: registration.registrationType,
      teamName: registration.teamName,
      isTeamLeader: Boolean(member.isLeader),
      teammate: teammate || {},
      residence: member.residence || '',
      gender: member.gender || '',
    });

    await newUser.save();

    // 4. Generate JWT auth token for instant access
    const token = generateToken({
      id: newUser._id,
      email: newUser.email,
      role: newUser.role,
    });

    return sendSuccess(
      res,
      `Student account activated successfully! Welcome to BugForge, ${member.fullName}.`,
      {
        user: {
          id: newUser._id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          college: newUser.college,
          department: newUser.department,
          rollNumber: newUser.rollNumber,
          phone: newUser.phone,
          registrationId: newUser.registrationId,
          registrationType: newUser.registrationType,
          teamName: newUser.teamName,
          isTeamLeader: newUser.isTeamLeader,
          teammate: newUser.teammate,
          createdAt: newUser.createdAt,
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
 * Verify Registration Status (Read-Only Status Check)
 * Allows participants to verify their registration status before setting password.
 * Returns sanitized, non-sensitive registration metadata.
 * POST /api/auth/verify-registration
 */
export const verifyRegistration = async (req, res, next) => {
  try {
    const { registrationId, email, studentNumber } = req.body;
    const cleanEmail = (email || '').toLowerCase().trim();
    const cleanStudentNumber = (studentNumber || '').trim();
    const cleanRegId = (registrationId || '').trim().toUpperCase();

    const verification = await verifyParticipantRegistration({
      registrationId: cleanRegId,
      email: cleanEmail,
      studentNumber: cleanStudentNumber,
    });

    if (!verification.verified) {
      return sendError(res, verification.message, 404);
    }

    const { member, registration, teammate } = verification;

    // Check if already activated
    const isAlreadyActivated = await User.exists({ email: cleanEmail });

    // Mask sensitive phone
    const phone = member.phone || '';
    const maskedPhone = phone.length > 4 ? `******${phone.slice(-4)}` : '******';

    return sendSuccess(res, 'Registration details verified successfully.', {
      registrationId: registration.registrationId,
      registrationType: registration.registrationType,
      teamName: registration.teamName,
      registrationStatus: registration.registrationStatus,
      participant: {
        fullName: member.fullName,
        collegeEmail: member.collegeEmail,
        studentNumber: member.studentNumber,
        branch: member.branch,
        isLeader: member.isLeader,
        maskedPhone,
      },
      teammate: teammate
        ? {
            name: teammate.name,
            branch: teammate.branch,
          }
        : null,
      isAlreadyActivated: Boolean(isAlreadyActivated),
    });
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
        registrationId: user.registrationId,
        registrationType: user.registrationType,
        teamName: user.teamName,
        isTeamLeader: user.isTeamLeader,
        teammate: user.teammate,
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
