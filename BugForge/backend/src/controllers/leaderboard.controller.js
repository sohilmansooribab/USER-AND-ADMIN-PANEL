import Score from '../models/Score.js';
import Event from '../models/Event.js';
import { sendSuccess } from '../utils/response.js';
import { isDbConnected } from '../config/db.js';

/**
 * Get Event Leaderboard Rankings
 */
export const getLeaderboard = async (req, res, next) => {
  try {
    const { eventId, limit = 50 } = req.query;

    if (!isDbConnected()) {
      return sendSuccess(res, 'Database is disconnected. Displaying empty leaderboard.', {
        leaderboard: [],
        currentUserStanding: null,
        totalParticipants: 0,
      });
    }

    let targetEventId = eventId;
    if (!targetEventId) {
      const liveEvent = await Event.findOne({ status: 'LIVE' }).sort({ createdAt: -1 });
      if (liveEvent) {
        targetEventId = liveEvent._id;
      }
    }

    if (!targetEventId) {
      return sendSuccess(res, 'No active event found. Leaderboard is empty.', {
        leaderboard: [],
        currentUserStanding: null,
      });
    }

    const scores = await Score.find({ event: targetEventId })
      .sort({ totalScore: -1, lastScoreUpdatedAt: 1 })
      .limit(parseInt(limit, 10))
      .populate('student', 'name college department avatarUrl teamName registrationId');

    // Add 1-based ranks
    let currentUserStanding = null;
    const leaderboard = scores.map((s, index) => {
      const isCurrentStudent = req.user && req.user._id && s.student && s.student._id.toString() === req.user._id.toString();
      const entry = {
        rank: index + 1,
        studentId: s.student ? s.student._id : null,
        name: s.student ? s.student.name : 'Participant',
        teamName: s.student ? s.student.teamName || '' : '',
        college: s.student ? s.student.college : '',
        department: s.student ? s.student.department : '',
        avatarUrl: s.student ? s.student.avatarUrl : '',
        totalScore: s.totalScore,
        acceptedBugsCount: s.acceptedBugsCount,
        criticalBugsCount: s.criticalBugsCount,
        verifiedFixesCount: s.verifiedFixesCount,
        lastScoreUpdatedAt: s.lastScoreUpdatedAt,
        isCurrentStudent: !!isCurrentStudent,
      };

      if (isCurrentStudent) {
        currentUserStanding = entry;
      }

      return entry;
    });

    return sendSuccess(res, 'Leaderboard retrieved successfully.', {
      leaderboard,
      currentUserStanding,
      totalParticipants: scores.length,
    });
  } catch (error) {
    next(error);
  }
};
