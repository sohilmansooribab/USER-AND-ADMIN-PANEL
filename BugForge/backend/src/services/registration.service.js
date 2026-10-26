import { getRegistrationModel } from '../models/Registration.js';
import { isDbConnected } from '../config/db.js';

/**
 * Normalizes email address for consistent matching
 */
const normalizeEmail = (email) => (email ? String(email).trim().toLowerCase() : '');

/**
 * Normalizes student roll number / ID for consistent matching
 */
const normalizeStudentNumber = (num) => (num ? String(num).trim() : '');

/**
 * Find confirmed registration by ID (e.g., REG-847291-A4F2)
 */
export const findRegistrationById = async (registrationId) => {
  if (!registrationId) return null;
  const RegistrationModel = getRegistrationModel();
  return await RegistrationModel.findOne({
    registrationId: registrationId.trim().toUpperCase(),
    registrationStatus: 'confirmed',
  });
};

/**
 * Find confirmed registration by member email address
 */
export const findRegistrationByEmail = async (email) => {
  if (!email) return null;
  const RegistrationModel = getRegistrationModel();
  return await RegistrationModel.findOne({
    'members.collegeEmail': normalizeEmail(email),
    registrationStatus: 'confirmed',
  });
};

/**
 * Find confirmed registration by member student number
 */
export const findRegistrationByStudentNumber = async (studentNumber) => {
  if (!studentNumber) return null;
  const RegistrationModel = getRegistrationModel();
  return await RegistrationModel.findOne({
    'members.studentNumber': normalizeStudentNumber(studentNumber),
    registrationStatus: 'confirmed',
  });
};

/**
 * Authoritatively verifies participant credentials against confirmed registration records.
 * Never trusts client flags. Requires registrationId, email, and studentNumber to strictly match.
 *
 * @param {Object} params
 * @param {string} params.registrationId - Official registration ID (REG-xxxxxx-XXXX)
 * @param {string} params.email - Member's official AKGEC college email
 * @param {string} params.studentNumber - Member's student number (7 or 8 digits)
 * @returns {Promise<{ verified: boolean, message?: string, member?: Object, registration?: Object, teammate?: Object }>}
 */
export const verifyParticipantRegistration = async ({ registrationId, email, studentNumber }) => {
  const normEmail = normalizeEmail(email);
  const normStudent = normalizeStudentNumber(studentNumber);
  const normId = (registrationId || '').trim().toUpperCase();

  if (!normId) {
    return { verified: false, message: 'Registration ID is required.' };
  }
  if (!normEmail) {
    return { verified: false, message: 'College email is required.' };
  }
  if (!normStudent) {
    return { verified: false, message: 'Student number is required.' };
  }

  const registration = await findRegistrationById(normId);

  if (!registration) {
    return {
      verified: false,
      message: `No confirmed registration found with ID "${normId}". Please verify your ticket details.`,
    };
  }

  // Find matching member in members array
  const member = registration.members.find(
    (m) =>
      normalizeEmail(m.collegeEmail) === normEmail &&
      normalizeStudentNumber(m.studentNumber) === normStudent
  );

  if (!member) {
    return {
      verified: false,
      message: 'Participant email or student number does not match this registration record.',
    };
  }

  // Identify teammate if team registration
  let teammate = null;
  if (registration.registrationType === 'team' && Array.isArray(registration.members)) {
    const otherMember = registration.members.find(
      (m) => normalizeEmail(m.collegeEmail) !== normEmail
    );
    if (otherMember) {
      teammate = {
        name: otherMember.fullName,
        email: otherMember.collegeEmail,
        studentNumber: otherMember.studentNumber,
        branch: otherMember.branch,
      };
    }
  }

  return {
    verified: true,
    registration: {
      registrationId: registration.registrationId,
      registrationType: registration.registrationType,
      teamName: registration.teamName,
      registrationStatus: registration.registrationStatus,
      createdAt: registration.createdAt,
    },
    member: {
      fullName: member.fullName,
      firstName: member.firstName,
      studentNumber: member.studentNumber,
      collegeEmail: member.collegeEmail,
      phone: member.phone,
      branch: member.branch,
      residence: member.residence,
      gender: member.gender,
      isLeader: member.isLeader,
    },
    teammate,
  };
};

/**
 * List confirmed registrations for administrative overview and verification.
 */
export const listConfirmedRegistrations = async ({ search, type, page = 1, limit = 20 }) => {
  const RegistrationModel = getRegistrationModel();
  const query = { registrationStatus: 'confirmed' };

  if (type) {
    query.registrationType = type.toLowerCase();
  }

  if (search) {
    const s = search.trim();
    query.$or = [
      { registrationId: { $regex: s, $options: 'i' } },
      { teamName: { $regex: s, $options: 'i' } },
      { 'members.fullName': { $regex: s, $options: 'i' } },
      { 'members.collegeEmail': { $regex: s, $options: 'i' } },
      { 'members.studentNumber': { $regex: s, $options: 'i' } },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip = (pageNum - 1) * limitNum;

  const [registrations, total] = await Promise.all([
    RegistrationModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    RegistrationModel.countDocuments(query),
  ]);

  return {
    registrations,
    total,
    page: pageNum,
    limit: limitNum,
    pages: Math.ceil(total / limitNum),
  };
};
