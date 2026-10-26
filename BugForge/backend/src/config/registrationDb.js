import mongoose from 'mongoose';

let registrationConn = null;

/**
 * Returns the Mongoose connection used for accessing registration records.
 * If REGISTRATION_MONGODB_URI is provided, uses a dedicated connection.
 * Otherwise, falls back to the default mongoose connection (shared database).
 */
export const getRegistrationConnection = () => {
  const regUri = process.env.REGISTRATION_MONGODB_URI;

  if (regUri) {
    if (!registrationConn) {
      registrationConn = mongoose.createConnection(regUri, {
        serverSelectionTimeoutMS: 5000,
      });

      registrationConn.on('connected', () => {
        console.log(`✅ [RegistrationDB] Connected to dedicated registration database: ${registrationConn.name}`);
      });

      registrationConn.on('error', (err) => {
        console.error('❌ [RegistrationDB] Connection error:', err.message);
      });
    }
    return registrationConn;
  }

  // Fallback to default connection
  return mongoose.connection;
};

export default getRegistrationConnection;
