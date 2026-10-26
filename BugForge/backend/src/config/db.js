import mongoose from 'mongoose';

// Disable buffering globally so queries fail fast with clear errors if DB is disconnected
mongoose.set('bufferCommands', false);

let isConnected = false;

/**
 * Connect to MongoDB Atlas or local MongoDB
 * Handles connection pooling, error logging, and disconnection events
 */
export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.warn('⚠️ [MongoDB] Warning: MONGODB_URI is not set in environment variables. Database features will be unavailable.');
    isConnected = false;
    return null;
  }

  // Mask credentials for safe logging
  const maskedUri = uri.replace(/\/\/(.*):(.*)@/, '//***:***@');

  try {
    mongoose.set('strictQuery', true);
    mongoose.set('bufferCommands', false); // Fail fast instead of hanging when disconnected
    
    // Connection event listeners
    mongoose.connection.on('connected', () => {
      isConnected = true;
      console.log(`✅ [MongoDB] Connected successfully to database: ${mongoose.connection.name}`);
    });

    mongoose.connection.on('error', (err) => {
      isConnected = false;
      console.error('❌ [MongoDB] Connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      console.warn('⚠️ [MongoDB] Connection lost/disconnected.');
    });

    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });

    isConnected = true;
    console.log(`🚀 [MongoDB] Established connection to cluster (${maskedUri.split('@')[1] || 'local'})`);
    return conn;
  } catch (error) {
    isConnected = false;
    console.error('❌ [MongoDB] Initial connection failed:', error.message);
    // In production we allow retry without crashing entire server immediately
    return null;
  }
};

/**
 * Close MongoDB connection gracefully
 */
export const disconnectDB = async () => {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      isConnected = false;
      console.log('🛑 [MongoDB] Connection closed gracefully.');
    }
  } catch (error) {
    console.error('❌ [MongoDB] Error during disconnect:', error.message);
  }
};

/**
 * Returns boolean whether database is currently connected
 */
export const isDbConnected = () => {
  return mongoose.connection.readyState === 1;
};

/**
 * Returns safe database status metadata without exposing credentials
 */
export const getDbStatus = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const state = mongoose.connection.readyState;
  return {
    connected: state === 1,
    state: states[state] || 'unknown',
    databaseName: state === 1 ? mongoose.connection.name : null,
    host: state === 1 ? mongoose.connection.host : null,
  };
};

// Graceful shutdown listeners
const handleTermination = async (signal) => {
  console.log(`\n🛑 [Process] Received ${signal}. Closing MongoDB connection...`);
  await disconnectDB();
  process.exit(0);
};

process.on('SIGINT', () => handleTermination('SIGINT'));
process.on('SIGTERM', () => handleTermination('SIGTERM'));

export default connectDB;
