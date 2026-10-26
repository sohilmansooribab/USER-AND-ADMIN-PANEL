import mongoose from 'mongoose';

const SubmissionSchema = new mongoose.Schema(
  {
    submissionId: {
      type: String,
      unique: true,
      index: true,
    },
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
    round: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Round',
      required: true,
      index: true,
    },
    teamName: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    registrationId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    issueId: {
      type: String,
      required: [true, 'Issue reference ID is required'],
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Patch title is required'],
      trim: true,
    },
    fixDescription: {
      type: String,
      required: [true, 'Fix explanation is required'],
      trim: true,
    },
    patchSnippet: {
      type: String,
      trim: true,
      default: '',
    },
    verificationSteps: {
      type: String,
      trim: true,
      default: '',
    },
    evidenceScreenshot: {
      filename: { type: String, default: null },
      originalName: { type: String, default: null },
      path: { type: String, default: null },
      mimetype: { type: String, default: null },
      size: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: ['PENDING', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    awardedPoints: {
      type: Number,
      default: 0,
      min: 0,
    },
    adminFeedback: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

SubmissionSchema.pre('validate', function (next) {
  if (!this.submissionId) {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    this.submissionId = `FIX-${randomSuffix}`;
  }
  next();
});

SubmissionSchema.index({ student: 1, event: 1 });

export const Submission = mongoose.model('Submission', SubmissionSchema);
export default Submission;
