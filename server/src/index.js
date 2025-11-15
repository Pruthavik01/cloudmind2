// server/src/index.js
import express from 'express';
import http from 'http';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import config from './config.js';
import logger from './utils/logger.js';
import { initSocket } from './utils/socket.js';

// Routers
import promptRouter from './routes/prompt.js';
import plansRouter from './routes/plans.js';
import executionsRouter from './routes/executions.js';
import resourcesRouter from './routes/resources.js';

// Simple auth middleware placeholder (replace with real auth)
function fakeAuth(req, res, next) {
  // In production replace with JWT / session auth
  req.user = { email: process.env.ADMIN_EMAIL || 'admin@example.com', role: 'admin' };
  next();
}

const app = express();
app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(fakeAuth);

// Routes
app.use('/api/prompt', promptRouter);
app.use('/api/plans', plansRouter);
app.use('/api/executions', executionsRouter);
app.use('/api/resources', resourcesRouter);

// Health
app.get('/health', (req, res) => res.json({ ok: true, env: config.env }));

const httpServer = http.createServer(app);

// Initialize Socket.IO
initSocket(httpServer, { cors: { origin: config.corsOrigins.length ? config.corsOrigins : '*' } });

// Start DB + server
mongoose.connect(config.mongoUri, { })
  .then(() => {
    httpServer.listen(config.port, () => {
      logger.info(`Server listening on port ${config.port} (dryRun=${config.dryRun})`);
    });
  })
  .catch((err) => {
    logger.error('MongoDB connection failed', err);
    process.exit(1);
  });

export default app;
