import mongoose from 'mongoose';

const BugReportSchema = new mongoose.Schema(
  {
    reportId: {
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
    title: {
      type: String,
      required: [true, 'Bug title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    category: {
      type: String,
      required: [true, 'Vulnerability category is required'],
      enum: [
        'AUTHENTICATION',
        'ACCESS_CONTROL',
        'INJECTION',
        'XSS',
        'CSRF',
        'RATE_LIMIT',
        'DATA_EXPOSURE',
        'LOGIC_FLAW',
        'MISCONFIGURATION',
        'OTHER',
      ],
      default: 'OTHER',
    },
    severity: {
      type: String,
      required: [true, 'Severity rating is required'],
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'],
      default: 'MEDIUM',
      index: true,
    },
    targetUrl: {
      type: String,
      trim: true,
      required: [true, 'Target URL/endpoint is required'],
    },
    stepsToReproduce: {
      type: String,
      required: [true, 'Steps to reproduce are required'],
      trim: true,
    },
    expectedResult: {
      type: String,
      required: [true, 'Expected result is required'],
      trim: true,
    },
    actualResult: {
      type: String,
      required: [true, 'Actual result is required'],
      trim: true,
    },
    screenshot: {
      filename: { type: String, default: null },
      originalName: { type: String, default: null },
      path: { type: String, default: null },
      mimetype: { type: String, default: null },
      size: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: ['PENDING', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'DUPLICATE'],
      default: 'PENDING',
      index: true,
    },
    duplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BugReport',
      default: null,
    },
    adminFeedback: {
      type: String,
      trim: true,
      default: '',
    },
    awardedPoints: {
      type: Number,
      default: 0,
      min: 0,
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

// Auto-generate human-friendly reportId before validation
BugReportSchema.pre('validate', function (next) {
  if (!this.reportId) {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    this.reportId = `BUG-${randomSuffix}`;
  }
  next();
});

// Indexes for fast querying
BugReportSchema.index({ student: 1, createdAt: -1 });
BugReportSchema.index({ event: 1, status: 1 });
BugReportSchema.index({ round: 1, status: 1 });

export const BugReport = mongoose.model('BugReport', BugReportSchema);
export default BugReport;
