import BugReport from '../models/BugReport.js';
import Event from '../models/Event.js';
import Round from '../models/Round.js';
import { sendSuccess, sendError } from '../utils/response.js';

/**
 * Submit a New Bug Report (Round 1)
 */
export const submitBugReport = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const { eventId, roundId, title, category, severity, targetUrl, stepsToReproduce, expectedResult, actualResult } =
      req.body;

    // 1. Verify Event exists and is LIVE
    const event = await Event.findById(eventId);
    if (!event) {
      return sendError(res, 'Event not found.', 404);
    }
    if (event.status !== 'LIVE') {
      return sendError(res, `Submissions closed. Event status is ${event.status}.`, 403);
    }

    // 2. Verify Round exists and is ACTIVE
    const round = await Round.findById(roundId);
    if (!round) {
      return sendError(res, 'Round not found.', 404);
    }
    if (round.status !== 'ACTIVE') {
      return sendError(res, `Submissions closed. Round status is ${round.status}.`, 403);
    }

    // 3. Server-side Deadline Enforcement
    const now = new Date();
    if (round.deadline && now > new Date(round.deadline)) {
      return sendError(res, 'Submission deadline for this round has passed.', 403);
    }

    // 4. Duplicate Check (same student, same round, same title or target URL)
    const existingSimilar = await BugReport.findOne({
      student: studentId,
      round: roundId,
      $or: [
        { title: { $regex: new RegExp(`^${title.trim()}$`, 'i') } },
        { targetUrl: targetUrl.trim() },
      ],
    });

    if (existingSimilar) {
      return sendError(
        res,
        'Duplicate submission warning: You have already submitted a bug report with an identical title or target endpoint in this round.',
        409
      );
    }

    // 5. Handle Screenshot Attachment
    let screenshotData = null;
    if (req.file) {
      screenshotData = {
        filename: req.file.filename,
        originalName: req.file.originalname,
        path: `/uploads/${req.file.filename}`,
        mimetype: req.file.mimetype,
        size: req.file.size,
      };
    }

    // 6. Create Bug Report with strict default values
    const bugReport = new BugReport({
      student: studentId,
      event: eventId,
      round: roundId,
      title: title.trim(),
      category,
      severity,
      targetUrl: targetUrl.trim(),
      stepsToReproduce: stepsToReproduce.trim(),
      expectedResult: expectedResult.trim(),
      actualResult: actualResult.trim(),
      screenshot: screenshotData,
      teamName: req.user?.teamName || '',
      registrationId: req.user?.registrationId || '',
      status: 'PENDING',
      awardedPoints: 0,
      adminFeedback: '',
    });

    await bugReport.save();

    return sendSuccess(res, 'Bug report submitted successfully and queued for review.', { bugReport }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Get Authenticated Student's Own Bug Reports
 * Enforces ownership: query strictly filters by student = req.user._id
 */
export const getMyBugReports = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const { status, severity, roundId, page = 1, limit = 10, search } = req.query;

    const query = { student: studentId };

    if (status) query.status = status.toUpperCase();
    if (severity) query.severity = severity.toUpperCase();
    if (roundId) query.round = roundId;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { reportId: { $regex: search, $options: 'i' } },
        { targetUrl: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [reports, total] = await Promise.all([
      BugReport.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('round', 'roundNumber title status deadline')
        .populate('event', 'name'),
      BugReport.countDocuments(query),
    ]);

    const pagination = {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    };

    return sendSuccess(res, 'Bug reports retrieved.', { reports }, 200, pagination);
  } catch (error) {
    next(error);
  }
};

/**
 * Get Specific Bug Report Details by ID
 * Restricts access: Students can only view their own; Admins can view any
 */
export const getBugReportById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const report = await BugReport.findById(id)
      .populate('student', 'name email college rollNumber')
      .populate('round', 'roundNumber title deadline')
      .populate('event', 'name');

    if (!report) {
      return sendError(res, 'Bug report not found.', 404);
    }

    // Role ownership check
    if (req.user.role !== 'ADMIN' && report.student._id.toString() !== req.user._id.toString()) {
      return sendError(res, 'Access denied. You do not have permission to view another student\'s submission.', 403);
    }

    return sendSuccess(res, 'Bug report retrieved.', { report });
  } catch (error) {
    next(error);
  }
};
