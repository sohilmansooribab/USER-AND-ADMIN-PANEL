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
 */
export const submitRound2Patch = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const { eventId, roundId, issueId, title, fixDescription, patchSnippet, verificationSteps } = req.body;

    const round = await Round.findById(roundId);
    if (!round) {
      return sendError(res, 'Round not found.', 404);
    }
    if (round.status !== 'ACTIVE') {
      return sendError(res, `Round submissions are closed. Status: ${round.status}.`, 403);
    }

    const now = new Date();
    if (round.deadline && now > new Date(round.deadline)) {
      return sendError(res, 'Submission deadline for Round 2 has passed.', 403);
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
      event: eventId,
      round: roundId,
      issueId,
      title: title.trim(),
      fixDescription: fixDescription.trim(),
      patchSnippet: patchSnippet ? patchSnippet.trim() : '',
      verificationSteps: verificationSteps ? verificationSteps.trim() : '',
      evidenceScreenshot,
      status: 'PENDING',
      awardedPoints: 0,
    });

    await submission.save();

    return sendSuccess(res, 'Round 2 patch submitted successfully.', { submission }, 201);
  } catch (error) {
    next(error);
  }
};
