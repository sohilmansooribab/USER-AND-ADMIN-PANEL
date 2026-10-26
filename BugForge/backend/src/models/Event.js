import mongoose from 'mongoose';

const EventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      maxlength: [150, 'Event name cannot exceed 150 characters'],
    },
    tagline: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    targetApp: {
      name: { type: String, default: 'Staging Portal' },
      url: { type: String, default: '' },
      version: { type: String, default: '1.0' },
      notes: { type: String, default: '' },
    },
    status: {
      type: String,
      enum: ['DRAFT', 'UPCOMING', 'LIVE', 'PAUSED', 'CONCLUDED'],
      default: 'LIVE',
      index: true,
    },
    inScope: {
      type: [String],
      default: [],
    },
    outOfScope: {
      type: [String],
      default: [],
    },
    startTime: {
      type: Date,
      default: Date.now,
    },
    endTime: {
      type: Date,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

export const Event = mongoose.model('Event', EventSchema);
export default Event;
