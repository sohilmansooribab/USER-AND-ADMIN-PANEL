import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    firstName: {
      type: String,
      trim: true,
    },
    studentNumber: {
      type: String,
      required: true,
      trim: true,
    },
    collegeEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    residence: {
      type: String,
      default: null,
      trim: true,
    },
    branch: {
      type: String,
      required: true,
      trim: true,
    },
    gender: {
      type: String,
      required: true,
      trim: true,
    },
    isLeader: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const registrationSchema = new mongoose.Schema(
  {
    registrationId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    registrationType: {
      type: String,
      required: true,
      enum: ['solo', 'team'],
      index: true,
    },
    teamName: {
      type: String,
      required: true,
      trim: true,
    },
    teamLeader: {
      fullName: { type: String, trim: true },
      studentNumber: { type: String, trim: true },
      collegeEmail: { type: String, trim: true, lowercase: true },
      phone: { type: String, trim: true },
      branch: { type: String, trim: true },
      gender: { type: String, trim: true },
    },
    members: {
      type: [participantSchema],
      required: true,
    },
    registrationStatus: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled'],
      default: 'confirmed',
      index: true,
    },
    confirmationEmailSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: 'registrations',
  }
);

let secondaryConn = null;
let SecondaryRegistration = null;

/**
 * Returns the Registration model.
 * If REGISTRATION_MONGODB_URI is provided and distinct from MONGODB_URI,
 * uses a dedicated secondary connection. Otherwise uses default connection.
 */
export const getRegistrationModel = () => {
  const regUri = process.env.REGISTRATION_MONGODB_URI;
  const primaryUri = process.env.MONGODB_URI;

  if (regUri && regUri !== primaryUri) {
    if (!secondaryConn) {
      secondaryConn = mongoose.createConnection(regUri, {
        serverSelectionTimeoutMS: 5000,
      });
      SecondaryRegistration = secondaryConn.model('Registration', registrationSchema);
    }
    return SecondaryRegistration;
  }

  if (mongoose.models.Registration) {
    return mongoose.models.Registration;
  }
  return mongoose.model('Registration', registrationSchema);
};

export const Registration = mongoose.models.Registration || mongoose.model('Registration', registrationSchema);
export default Registration;
