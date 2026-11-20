import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Import database status helper
import { getDbStatus, isDbConnected } from './config/db.js';

// Import route modules
import authRoutes from './routes/auth.routes.js';
import studentRoutes from './routes/student.routes.js';
import bugRoutes from './routes/bug.routes.js';
import roundRoutes from './routes/round.routes.js';
import leaderboardRoutes from './routes/leaderboard.routes.js';
import adminRoutes from './routes/admin.routes.js';

// Import error middleware
import { notFoundHandler, errorHandler } from './middleware/error.middleware.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// 1. Security Headers via Helmet
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allows uploaded screenshot access from frontend
  })
);

// 2. CORS configuration
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, Postman)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS Policy: Origin ${origin} is not allowed.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// 3. Body Parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 4. Static Uploads Folder
const uploadPath = path.resolve(__dirname, '../uploads');
app.use('/uploads', express.static(uploadPath));

// 5. Root & Health Check Endpoints
app.get('/', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'BugForge Security Backend API Server is active.',
    version: '1.0.0',
    docs: '/api/health',
    endpoints: {
      health: 'http://localhost:5000/api/health',
      dbHealth: 'http://localhost:5000/api/health/db',
      leaderboard: 'http://localhost:5000/api/leaderboard',
    },
  });
});

app.get('/api/health', (req, res) => {
  return res.status(200).json({
    status: 'UP',
    service: 'BugForge Backend API',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health/db', (req, res) => {
  const dbStatus = getDbStatus();
  const statusCode = dbStatus.connected ? 200 : 503;

  return res.status(statusCode).json({
    status: dbStatus.connected ? 'HEALTHY' : 'UNAVAILABLE',
    database: {
      connected: dbStatus.connected,
      state: dbStatus.state,
      name: dbStatus.databaseName,
    },
    timestamp: new Date().toISOString(),
  });
});

// 6. API Route Handlers
app.use('/api/auth', authRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/bugs', bugRoutes);
app.use('/api/rounds', roundRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/admin', adminRoutes);

// 7. Error Handling Middleware
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
