import Event from '../models/Event.js';
import Round from '../models/Round.js';
import BugReport from '../models/BugReport.js';
import Submission from '../models/Submission.js';
import Score from '../models/Score.js';
import User from '../models/User.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Get Student Dashboard Overview
 * Returns active event, active rounds, student stats, recent bug reports, and recent fixes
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

    const [
      totalBugs,
      pendingBugs,
      acceptedBugs,
      rejectedBugs,
      round2Fixes,
      pendingFixes,
      acceptedFixes,
      recentBugs,
      recentFixes,
      studentUser,
    ] = await Promise.all([
      BugReport.countDocuments(query),
      BugReport.countDocuments({ ...query, status: { $in: ['PENDING', 'UNDER_REVIEW'] } }),
      BugReport.countDocuments({ ...query, status: 'ACCEPTED' }),
      BugReport.countDocuments({ ...query, status: { $in: ['REJECTED', 'DUPLICATE'] } }),
      Submission.countDocuments({ student: studentId }),
      Submission.countDocuments({ student: studentId, status: { $in: ['PENDING', 'UNDER_REVIEW'] } }),
      Submission.countDocuments({ student: studentId, status: 'ACCEPTED' }),
      BugReport.find(query).sort({ createdAt: -1 }).limit(5).populate('round', 'roundNumber title'),
      Submission.find({ student: studentId }).sort({ createdAt: -1 }).limit(5).populate('round', 'roundNumber title'),
      User.findById(studentId),
    ]);

    const stats = {
      totalSubmissions: totalBugs + round2Fixes,
      bugReportsCount: totalBugs,
      round2FixesCount: round2Fixes,
      pendingReview: pendingBugs + pendingFixes,
      acceptedCount: acceptedBugs + acceptedFixes,
      rejectedCount: rejectedBugs,
      acceptedBugsCount: acceptedBugs,
      acceptedFixesCount: acceptedFixes,
      totalScore: studentScore ? studentScore.totalScore : 0,
      leaderboardRank: rank,
    };

    return sendSuccess(res, 'Student dashboard retrieved successfully.', {
      event: currentEvent,
      rounds,
      stats,
      recentBugs,
      recentFixes,
      student: studentUser || req.user,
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

    const [totalBugs, totalFixes, student] = await Promise.all([
      BugReport.countDocuments({ student: studentId }),
      Submission.countDocuments({ student: studentId }),
      User.findById(studentId),
    ]);

    const totalSubmissions = totalBugs + totalFixes;

    return sendSuccess(res, 'Participation status retrieved.', {
      isRegistered: true,
      role: req.user.role,
      registrationId: student?.registrationId || '',
      teamName: student?.teamName || '',
      registrationType: student?.registrationType || '',
      isTeamLeader: student?.isTeamLeader || false,
      teammate: student?.teammate || null,
      activeEvent: activeEvent ? { id: activeEvent._id, name: activeEvent.name, status: activeEvent.status } : null,
      hasSubmitted: totalSubmissions > 0,
      totalSubmissions,
      round1BugReportsCount: totalBugs,
      round2FixesCount: totalFixes,
    });
  } catch (error) {
    next(error);
  }
};
