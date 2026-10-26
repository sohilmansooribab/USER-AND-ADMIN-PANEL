import mongoose from 'mongoose';

const ScoreSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    totalScore: {
      type: Number,
      default: 0,
      index: true,
    },
    acceptedBugsCount: {
      type: Number,
      default: 0,
    },
    criticalBugsCount: {
      type: Number,
      default: 0,
    },
    highBugsCount: {
      type: Number,
      default: 0,
    },
    mediumBugsCount: {
      type: Number,
      default: 0,
    },
    lowBugsCount: {
      type: Number,
      default: 0,
    },
    verifiedFixesCount: {
      type: Number,
      default: 0,
    },
    lastScoreUpdatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure one score record per student per event
ScoreSchema.index({ student: 1, event: 1 }, { unique: true });

// Fast leaderboard sorting index (descending score, ascending time for ties)
ScoreSchema.index({ event: 1, totalScore: -1, lastScoreUpdatedAt: 1 });

export const Score = mongoose.model('Score', ScoreSchema);
export default Score;
