import User from '../models/User.js';
import Event from '../models/Event.js';
import Round from '../models/Round.js';
import BugReport from '../models/BugReport.js';
import Submission from '../models/Submission.js';
import Score from '../models/Score.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { convertToCSV } from '../utils/csvExporter.js';
import { listConfirmedRegistrations } from '../services/registration.service.js'; 

/**
 * Recalculate Student Score Record
 * Aggregates all accepted BugReports and Submissions to ensure exact points
 */
export const recalculateStudentScore = async (studentId, eventId) => {
  const [acceptedReports, acceptedFixes] = await Promise.all([
    BugReport.find({ student: studentId, event: eventId, status: 'ACCEPTED' }),
    Submission.find({ student: studentId, event: eventId, status: 'ACCEPTED' }),
  ]);

  const bugPoints = acceptedReports.reduce((sum, r) => sum + (r.awardedPoints || 0), 0);
  const fixPoints = acceptedFixes.reduce((sum, f) => sum + (f.awardedPoints || 0), 0);
  const totalScore = bugPoints + fixPoints;

  const criticalCount = acceptedReports.filter((r) => r.severity === 'CRITICAL').length;
  const highCount = acceptedReports.filter((r) => r.severity === 'HIGH').length;
  const mediumCount = acceptedReports.filter((r) => r.severity === 'MEDIUM').length;
  const lowCount = acceptedReports.filter((r) => r.severity === 'LOW').length;

  const scoreRecord = await Score.findOneAndUpdate(
    { student: studentId, event: eventId },
    {
      $set: {
        totalScore,
        acceptedBugsCount: acceptedReports.length,
        criticalBugsCount: criticalCount,
        highBugsCount: highCount,
        mediumBugsCount: mediumCount,
        lowBugsCount: lowCount,
        verifiedFixesCount: acceptedFixes.length,
        lastScoreUpdatedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  return scoreRecord;
};

/**
 * Admin Dashboard Statistics
 */
export const getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalStudents,
      totalEvents,
      activeEvent,
      totalBugs,
      pendingBugs,
      acceptedBugs,
      rejectedBugs,
      duplicateBugs,
      criticalBugs,
      totalFixes,
      pendingFixes,
      acceptedFixes,
    ] = await Promise.all([
      User.countDocuments({ role: 'STUDENT' }),
      Event.countDocuments(),
      Event.findOne({ status: 'LIVE' }).sort({ createdAt: -1 }),
      BugReport.countDocuments(),
      BugReport.countDocuments({ status: { $in: ['PENDING', 'UNDER_REVIEW'] } }),
      BugReport.countDocuments({ status: 'ACCEPTED' }),
      BugReport.countDocuments({ status: 'REJECTED' }),
      BugReport.countDocuments({ status: 'DUPLICATE' }),
      BugReport.countDocuments({ severity: 'CRITICAL', status: 'ACCEPTED' }),
      Submission.countDocuments(),
      Submission.countDocuments({ status: { $in: ['PENDING', 'UNDER_REVIEW'] } }),
      Submission.countDocuments({ status: 'ACCEPTED' }),
    ]);

    // Aggregate total points awarded from both bugs and fixes
    const [bugPointsAgg, fixPointsAgg] = await Promise.all([
      BugReport.aggregate([
        { $match: { status: 'ACCEPTED' } },
        { $group: { _id: null, totalPoints: { $sum: '$awardedPoints' } } },
      ]),
      Submission.aggregate([
        { $match: { status: 'ACCEPTED' } },
        { $group: { _id: null, totalPoints: { $sum: '$awardedPoints' } } },
      ]),
    ]);

    const totalAwardedBugPoints = bugPointsAgg[0] ? bugPointsAgg[0].totalPoints : 0;
    const totalAwardedFixPoints = fixPointsAgg[0] ? fixPointsAgg[0].totalPoints : 0;

    return sendSuccess(res, 'Admin dashboard statistics retrieved.', {
      stats: {
        totalStudents,
        totalEvents,
        activeEvent: activeEvent ? { id: activeEvent._id, name: activeEvent.name, status: activeEvent.status } : null,
        totalBugs,
        pendingBugs,
        acceptedBugs,
        rejectedBugs,
        duplicateBugs,
        criticalBugs,
        totalFixes,
        pendingFixes,
        acceptedFixes,
        totalAwardedBugPoints,
        totalAwardedFixPoints,
        totalAwardedPoints: totalAwardedBugPoints + totalAwardedFixPoints,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * List, Filter, and Paginate Students
 */
export const getStudents = async (req, res, next) => {
  try {
    const { search, college, teamName, page = 1, limit = 20, isBlocked } = req.query;

    const query = { role: 'STUDENT' };

    if (isBlocked !== undefined) {
      query.isBlocked = isBlocked === 'true';
    }

    if (college) {
      query.college = { $regex: college, $options: 'i' };
    }

    if (teamName) {
      query.teamName = { $regex: teamName, $options: 'i' };
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } },
        { teamName: { $regex: search, $options: 'i' } },
        { registrationId: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [students, total] = await Promise.all([
      User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      User.countDocuments(query),
    ]);

    return sendSuccess(
      res,
      'Students list retrieved.',
      { students },
      200,
      { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * View Single Student Details & Submissions
 */
export const getStudentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const student = await User.findById(id);
    if (!student || student.role !== 'STUDENT') {
      return sendError(res, 'Student record not found.', 404);
    }

    const [bugReports, fixes, scores] = await Promise.all([
      BugReport.find({ student: id }).sort({ createdAt: -1 }).populate('round', 'roundNumber title'),
      Submission.find({ student: id }).sort({ createdAt: -1 }).populate('round', 'roundNumber title'),
      Score.find({ student: id }).populate('event', 'name'),
    ]);

    return sendSuccess(res, 'Student details retrieved.', {
      student,
      bugReports,
      fixes,
      scores,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a New BugForge Event
 */
export const createEvent = async (req, res, next) => {
  try {
    const { name, tagline, description, targetApp, status, inScope, outOfScope, startTime, endTime } = req.body;

    const event = new Event({
      name: name.trim(),
      tagline: tagline || '',
      description: description || '',
      targetApp: targetApp || {},
      status: status || 'DRAFT',
      inScope: Array.isArray(inScope) ? inScope : [],
      outOfScope: Array.isArray(outOfScope) ? outOfScope : [],
      startTime: startTime || new Date(),
      endTime,
      createdBy: req.user._id,
    });

    await event.save();
    return sendSuccess(res, 'Event created successfully.', { event }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Update Event Details / Status
 */
export const updateEvent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const allowed = ['name', 'tagline', 'description', 'targetApp', 'status', 'inScope', 'outOfScope', 'startTime', 'endTime'];

    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const event = await Event.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true });
    if (!event) {
      return sendError(res, 'Event not found.', 404);
    }

    return sendSuccess(res, 'Event updated successfully.', { event });
  } catch (error) {
    next(error);
  }
};

/**
 * List All Events
 */
export const getEvents = async (req, res, next) => {
  try {
    const events = await Event.find().sort({ createdAt: -1 });
    return sendSuccess(res, 'Events list retrieved.', { events });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a Round for an Event
 */
export const createRound = async (req, res, next) => {
  try {
    const { eventId, roundNumber, title, description, instructions, status, deadline, scoringConfig } = req.body;

    const event = await Event.findById(eventId);
    if (!event) return sendError(res, 'Event not found.', 404);

    const round = new Round({
      event: eventId,
      roundNumber,
      title: title.trim(),
      description: description || '',
      instructions: instructions || '',
      status: status || 'UPCOMING',
      deadline,
      scoringConfig: scoringConfig || {},
    });

    await round.save();
    return sendSuccess(res, 'Round created successfully.', { round }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Update a Round
 */
export const updateRound = async (req, res, next) => {
  try {
    const { id } = req.params;
    const allowed = ['title', 'description', 'instructions', 'status', 'deadline', 'scoringConfig'];

    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const round = await Round.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true });
    if (!round) return sendError(res, 'Round not found.', 404);

    return sendSuccess(res, 'Round updated successfully.', { round });
  } catch (error) {
    next(error);
  }
};

/**
 * View All Bug Reports with Filters
 */
export const getAllBugReports = async (req, res, next) => {
  try {
    const { status, severity, eventId, roundId, studentId, search, page = 1, limit = 20 } = req.query;

    const query = {};
    if (status) query.status = status.toUpperCase();
    if (severity) query.severity = severity.toUpperCase();
    if (eventId) query.event = eventId;
    if (roundId) query.round = roundId;
    if (studentId) query.student = studentId;

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { reportId: { $regex: search, $options: 'i' } },
        { targetUrl: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [reports, total] = await Promise.all([
      BugReport.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('student', 'name email college rollNumber teamName registrationId')
        .populate('round', 'roundNumber title')
        .populate('event', 'name'),
      BugReport.countDocuments(query),
    ]);

    return sendSuccess(
      res,
      'Bug reports retrieved.',
      { reports },
      200,
      { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Review, Evaluate, and Score a Bug Report
 */
export const reviewBugReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, awardedPoints = 0, adminFeedback = '', duplicateOf } = req.body;

    const validStatuses = ['PENDING', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'DUPLICATE'];
    if (!validStatuses.includes(status)) {
      return sendError(res, `Invalid status. Must be one of: [${validStatuses.join(', ')}]`, 400);
    }

    const report = await BugReport.findById(id);
    if (!report) {
      return sendError(res, 'Bug report not found.', 404);
    }

    // Update report review fields
    report.status = status;
    report.awardedPoints = status === 'ACCEPTED' ? Math.max(0, parseInt(awardedPoints, 10)) : 0;
    report.adminFeedback = adminFeedback.trim();
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    if (status === 'DUPLICATE' && duplicateOf) {
      report.duplicateOf = duplicateOf;
    }

    await report.save();

    // Recalculate student score atomically to prevent double counting
    const updatedScore = await recalculateStudentScore(report.student, report.event);

    return sendSuccess(res, 'Bug report reviewed and score updated.', {
      report,
      studentScore: updatedScore,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * View All Round 2 Patch Submissions with Filters
 */
export const getAllSubmissions = async (req, res, next) => {
  try {
    const { status, eventId, roundId, studentId, search, page = 1, limit = 20 } = req.query;

    const query = {};
    if (status) query.status = status.toUpperCase();
    if (eventId) query.event = eventId;
    if (roundId) query.round = roundId;
    if (studentId) query.student = studentId;

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { issueId: { $regex: search, $options: 'i' } },
        { submissionId: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [submissions, total] = await Promise.all([
      Submission.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('student', 'name email college rollNumber teamName registrationId')
        .populate('round', 'roundNumber title')
        .populate('event', 'name'),
      Submission.countDocuments(query),
    ]);

    return sendSuccess(
      res,
      'Round 2 patch submissions retrieved.',
      { submissions },
      200,
      { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Review, Evaluate, and Score a Round 2 Patch Submission
 */
export const reviewSubmission = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, awardedPoints = 0, adminFeedback = '' } = req.body;

    const validStatuses = ['PENDING', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED'];
    if (!validStatuses.includes(status)) {
      return sendError(res, `Invalid status. Must be one of: [${validStatuses.join(', ')}]`, 400);
    }

    const submission = await Submission.findById(id);
    if (!submission) {
      return sendError(res, 'Patch submission not found.', 404);
    }

    submission.status = status;
    submission.awardedPoints = status === 'ACCEPTED' ? Math.max(0, parseInt(awardedPoints, 10)) : 0;
    submission.adminFeedback = adminFeedback.trim();
    submission.reviewedBy = req.user._id;
    submission.reviewedAt = new Date();

    await submission.save();

    // Recalculate student score atomically
    const updatedScore = await recalculateStudentScore(submission.student, submission.event);

    return sendSuccess(res, 'Round 2 patch submission reviewed and score updated.', {
      submission,
      studentScore: updatedScore,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * View Verified Registrations from Registration Collection
 */
export const getRegistrations = async (req, res, next) => {
  try {
    const { search, type, page = 1, limit = 20 } = req.query;
    const data = await listConfirmedRegistrations({ search, type, page, limit });
    return sendSuccess(res, 'Confirmed event registrations retrieved.', data, 200, {
      page: data.page,
      limit: data.limit,
      total: data.total,
      pages: data.pages,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Export Submissions to CSV (Supports Bug Reports and Round 2 Patches)
 */
export const exportSubmissionsCsv = async (req, res, next) => {
  try {
    const { eventId, type = 'bugs' } = req.query;

    if (type === 'fixes') {
      const query = {};
      if (eventId) query.event = eventId;

      const fixes = await Submission.find(query)
        .sort({ createdAt: -1 })
        .populate('student', 'name email college rollNumber teamName registrationId')
        .populate('round', 'roundNumber title');

      const fields = [
        { label: 'Fix Submission ID', value: 'submissionId' },
        { label: 'Issue Ref', value: 'issueId' },
        { label: 'Student Name', value: (f) => (f.student ? f.student.name : '') },
        { label: 'Student Email', value: (f) => (f.student ? f.student.email : '') },
        { label: 'Team Name', value: (f) => (f.student ? f.student.teamName || '' : '') },
        { label: 'Registration ID', value: (f) => (f.student ? f.student.registrationId || '' : '') },
        { label: 'College', value: (f) => (f.student ? f.student.college : '') },
        { label: 'Roll Number', value: (f) => (f.student ? f.student.rollNumber : '') },
        { label: 'Patch Title', value: 'title' },
        { label: 'Fix Description', value: 'fixDescription' },
        { label: 'Status', value: 'status' },
        { label: 'Awarded Points', value: 'awardedPoints' },
        { label: 'Admin Feedback', value: 'adminFeedback' },
        { label: 'Submitted At', value: (f) => new Date(f.createdAt).toISOString() },
      ];

      const csvData = convertToCSV(fixes, fields);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="bugforge_round2_patches_export.csv"');
      return res.status(200).send(csvData);
    }

    // Default: Export Bug Reports
    const query = {};
    if (eventId) query.event = eventId;

    const reports = await BugReport.find(query)
      .sort({ createdAt: -1 })
      .populate('student', 'name email college rollNumber teamName registrationId')
      .populate('round', 'roundNumber title');

    const fields = [
      { label: 'Report ID', value: 'reportId' },
      { label: 'Student Name', value: (r) => (r.student ? r.student.name : '') },
      { label: 'Student Email', value: (r) => (r.student ? r.student.email : '') },
      { label: 'Team Name', value: (r) => (r.student ? r.student.teamName || '' : '') },
      { label: 'Registration ID', value: (r) => (r.student ? r.student.registrationId || '' : '') },
      { label: 'College', value: (r) => (r.student ? r.student.college : '') },
      { label: 'Roll Number', value: (r) => (r.student ? r.student.rollNumber : '') },
      { label: 'Round', value: (r) => (r.round ? `Round ${r.round.roundNumber}` : '') },
      { label: 'Bug Title', value: 'title' },
      { label: 'Category', value: 'category' },
      { label: 'Severity', value: 'severity' },
      { label: 'Target URL', value: 'targetUrl' },
      { label: 'Status', value: 'status' },
      { label: 'Awarded Points', value: 'awardedPoints' },
      { label: 'Admin Feedback', value: 'adminFeedback' },
      { label: 'Submission Time', value: (r) => new Date(r.createdAt).toISOString() },
    ];

    const csvData = convertToCSV(reports, fields);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="bugforge_submissions_export.csv"');
    return res.status(200).send(csvData);
  } catch (error) {
    next(error);
  }
};
