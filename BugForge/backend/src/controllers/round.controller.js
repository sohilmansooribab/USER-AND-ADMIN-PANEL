import Round from '../models/Round.js';
import Submission from '../models/Submission.js';
import Event from '../models/Event.js';
import { sendSuccess, sendError } from '../utils/response.js';

/**
 * Get All Rounds for Current Event
 */
export const getActiveRounds = async (req, res, next) => {
  try {
    const { eventId } = req.query;

    let query = {};
    if (eventId) {
      query.event = eventId;
    } else {
      const activeEvent = await Event.findOne({ status: 'LIVE' }).sort({ createdAt: -1 });
      if (activeEvent) query.event = activeEvent._id;
    }

    const rounds = await Round.find(query).sort({ roundNumber: 1 });
    return sendSuccess(res, 'Rounds retrieved.', { rounds });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Round Details by ID
 */
export const getRoundDetails = async (req, res, next) => {
  try {
    const { id } = req.params;

    const round = await Round.findById(id).populate('event', 'name status');
    if (!round) {
      return sendError(res, 'Round not found.', 404);
    }

    const now = new Date();
    const remainingSeconds = round.deadline ? Math.max(0, Math.floor((new Date(round.deadline) - now) / 1000)) : null;

    return sendSuccess(res, 'Round details retrieved.', {
      round,
      remainingSeconds,
      isExpired: remainingSeconds === 0,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Submit a Patch / Fix for Round 2
 * Enforces:
 * - Round must exist and be roundNumber === 2
 * - Round status must be ACTIVE
 * - Event must be LIVE
 * - Deadline not passed
 * - Duplicate check: student cannot submit multiple fixes for identical issueId in the same round
 */
export const submitRound2Patch = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const { eventId, roundId, issueId, title, fixDescription, patchSnippet, verificationSteps } = req.body;

    const round = await Round.findById(roundId);
    if (!round) {
      return sendError(res, 'Round not found.', 404);
    }

    if (round.roundNumber !== 2) {
      return sendError(res, 'Patch submissions are only valid for Round 2.', 400);
    }

    if (round.status !== 'ACTIVE') {
      return sendError(res, `Round submissions are closed. Status: ${round.status}.`, 403);
    }

    // Check Event Status
    const event = await Event.findById(eventId || round.event);
    if (!event) {
      return sendError(res, 'Event not found.', 404);
    }
    if (event.status !== 'LIVE') {
      return sendError(res, `Submissions closed. Event status is ${event.status}.`, 403);
    }

    // Deadline check
    const now = new Date();
    if (round.deadline && now > new Date(round.deadline)) {
      return sendError(res, 'Submission deadline for Round 2 has passed.', 403);
    }

    // Duplicate Check: Same student, same round, same issueId
    const existingPatch = await Submission.findOne({
      student: studentId,
      round: roundId,
      issueId: issueId.trim(),
    });

    if (existingPatch) {
      return sendError(
        res,
        `You have already submitted a patch solution for issue "${issueId}". Duplicate submissions for the same issue are not permitted.`,
        409
      );
    }

    let evidenceScreenshot = null;
    if (req.file) {
      evidenceScreenshot = {
        filename: req.file.filename,
        originalName: req.file.originalname,
        path: `/uploads/${req.file.filename}`,
        mimetype: req.file.mimetype,
        size: req.file.size,
      };
    }

    const submission = new Submission({
      student: studentId,
      event: event._id,
      round: roundId,
      issueId: issueId.trim(),
      title: title.trim(),
      fixDescription: fixDescription.trim(),
      patchSnippet: patchSnippet ? patchSnippet.trim() : '',
      verificationSteps: verificationSteps ? verificationSteps.trim() : '',
      evidenceScreenshot,
      status: 'PENDING',
      awardedPoints: 0,
    });

    await submission.save();

    return sendSuccess(res, 'Round 2 patch submitted successfully and queued for evaluation.', { submission }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Get Authenticated Student's Own Round 2 Patch Submissions
 */
export const getMyPatches = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const { status, roundId } = req.query;

    const query = { student: studentId };
    if (status) query.status = status.toUpperCase();
    if (roundId) query.round = roundId;

    const patches = await Submission.find(query)
      .sort({ createdAt: -1 })
      .populate('round', 'roundNumber title deadline status')
      .populate('event', 'name');

    return sendSuccess(res, 'Round 2 patch submissions retrieved.', { patches });
  } catch (error) {
    next(error);
  }
};
