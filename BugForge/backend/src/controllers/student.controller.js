import Event from '../models/Event.js';
import Round from '../models/Round.js';
import BugReport from '../models/BugReport.js';
import Submission from '../models/Submission.js';
import Score from '../models/Score.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Get Student Dashboard Overview
 * Returns active event, active rounds, student stats, and recent submissions
 */
export const getDashboard = async (req, res, next) => {
  try {
    const studentId = req.user._id;

    // Find current active/live event (or fallback to latest)
    let currentEvent = await Event.findOne({ status: 'LIVE' }).sort({ createdAt: -1 });
    if (!currentEvent) {
      currentEvent = await Event.findOne().sort({ createdAt: -1 });
    }

    let rounds = [];
    let studentScore = null;
    let rank = null;

    if (currentEvent) {
      // Find rounds for this event
      rounds = await Round.find({ event: currentEvent._id }).sort({ roundNumber: 1 });

      // Find student score record
      studentScore = await Score.findOne({ student: studentId, event: currentEvent._id });

      // Compute rank if student has a score
      if (studentScore) {
        const higherScoresCount = await Score.countDocuments({
          event: currentEvent._id,
          totalScore: { $gt: studentScore.totalScore },
        });
        rank = higherScoresCount + 1;
      }
    }

    // Student bug reports metrics
    const query = { student: studentId };
    if (currentEvent) {
      query.event = currentEvent._id;
    }

    const [totalBugs, pendingBugs, acceptedBugs, rejectedBugs, round2Fixes, recentBugs] = await Promise.all([
      BugReport.countDocuments(query),
      BugReport.countDocuments({ ...query, status: { $in: ['PENDING', 'UNDER_REVIEW'] } }),
      BugReport.countDocuments({ ...query, status: 'ACCEPTED' }),
      BugReport.countDocuments({ ...query, status: { $in: ['REJECTED', 'DUPLICATE'] } }),
      Submission.countDocuments({ student: studentId }),
      BugReport.find(query).sort({ createdAt: -1 }).limit(5).populate('round', 'roundNumber title'),
    ]);

    const stats = {
      totalSubmissions: totalBugs + round2Fixes,
      bugReportsCount: totalBugs,
      round2FixesCount: round2Fixes,
      pendingReview: pendingBugs,
      acceptedCount: acceptedBugs,
      rejectedCount: rejectedBugs,
      totalScore: studentScore ? studentScore.totalScore : 0,
      leaderboardRank: rank,
    };

    return sendSuccess(res, 'Student dashboard retrieved successfully.', {
      event: currentEvent,
      rounds,
      stats,
      recentBugs,
      student: req.user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Student Participation Status
 */
export const getParticipationStatus = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const activeEvent = await Event.findOne({ status: 'LIVE' }).sort({ createdAt: -1 });

    const totalSubmissions = await BugReport.countDocuments({ student: studentId });

    return sendSuccess(res, 'Participation status retrieved.', {
      isRegistered: true,
      role: req.user.role,
      activeEvent: activeEvent ? { id: activeEvent._id, name: activeEvent.name, status: activeEvent.status } : null,
      hasSubmitted: totalSubmissions > 0,
      totalSubmissions,
    });
  } catch (error) {
    next(error);
  }
};
