import mongoose from 'mongoose';

const RoundSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    roundNumber: {
      type: Number,
      required: true,
      enum: [1, 2],
    },
    title: {
      type: String,
      required: [true, 'Round title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    instructions: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['UPCOMING', 'ACTIVE', 'COMPLETED'],
      default: 'UPCOMING',
      index: true,
    },
    startTime: {
      type: Date,
      default: Date.now,
    },
    deadline: {
      type: Date,
      required: true,
    },
    scoringConfig: {
      critical: { type: Number, default: 100 },
      high: { type: Number, default: 60 },
      medium: { type: Number, default: 35 },
      low: { type: Number, default: 15 },
      info: { type: Number, default: 5 },
      maxFixPoints: { type: Number, default: 120 },
    },
  },
  {
    timestamps: true,
  }
);

// Compound index on event and roundNumber
RoundSchema.index({ event: 1, roundNumber: 1 });

export const Round = mongoose.model('Round', RoundSchema);
export default Round;
