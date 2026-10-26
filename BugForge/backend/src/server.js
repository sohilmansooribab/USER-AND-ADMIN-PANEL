import dotenv from 'dotenv';
import app from './app.js';
import { connectDB } from './config/db.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

// Connect to MongoDB and start listening
const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log('====================================================');
      console.log(`🛡️  BugForge Security Backend API Server Started`);
      console.log(`🌐 Server Port:      http://localhost:${PORT}`);
      console.log(`🩺 Health Endpoint:  http://localhost:${PORT}/api/health`);
      console.log(`📊 DB Health Check:  http://localhost:${PORT}/api/health/db`);
      console.log(`⚙️  Environment:      ${process.env.NODE_ENV || 'development'}`);
      console.log('====================================================');
    });
  } catch (error) {
    console.error('❌ Failed to start BugForge server:', error.message);
    process.exit(1);
  }
};

startServer();
