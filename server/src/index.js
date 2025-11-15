import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import mongoose from 'mongoose';
import config, { validateConfig } from './config.js';
import logger from './utils/logger.js';
import { initializeSocket } from './utils/socket.js';

// Import routes
import promptRouter from './routes/prompt.js';
import plansRouter from './routes/plans.js';
import executionsRouter from './routes/executions.js';
import resourcesRouter from './routes/resources.js';

/**
 * Create Express app
 */
const app = express();
const httpServer = createServer(app);

/**
 * Middleware
 */
app.use(cors(config.cors));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.http(`${req.method} ${req.path}`, {
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip
    });
  });
  
  next();
});

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    env: config.env,
    dry_run: config.dryRun,
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

/**
 * API Routes
 */
app.use('/api/prompt', promptRouter);
app.use('/api/plans', plansRouter);
app.use('/api/executions', executionsRouter);
app.use('/api/resources', resourcesRouter);

/**
 * 404 Handler
 */
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
    timestamp: new Date().toISOString()
  });
});

/**
 * Global Error Handler
 */
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  // Don't expose internal errors in production
  const message = config.env === 'production' 
    ? 'Internal server error' 
    : err.message;

  res.status(err.status || 500).json({
    error: err.name || 'InternalServerError',
    message,
    ...(config.env !== 'production' && { stack: err.stack })
  });
});

/**
 * Database Connection
 */
async function connectDatabase() {
  try {
    await mongoose.connect(config.mongodb.uri, config.mongodb.options);
    
    logger.info('MongoDB connected', {
      host: mongoose.connection.host,
      database: mongoose.connection.name
    });

    // Handle connection events
    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB reconnected');
    });

  } catch (error) {
    logger.error('Failed to connect to MongoDB:', error);
    process.exit(1);
  }
}

/**
 * Initialize Server
 */
async function startServer() {
  try {
    // Validate configuration
    validateConfig();
    logger.info('Configuration validated');

    // Connect to database
    await connectDatabase();

    // Initialize Socket.IO
    initializeSocket(httpServer, config.socketIO.cors);
    logger.info('Socket.IO initialized');

    // Start HTTP server
    httpServer.listen(config.port, () => {
      logger.info(`Server started successfully`, {
        port: config.port,
        env: config.env,
        pid: process.pid,
        node_version: process.version
      });

      // Log startup info
      console.log('\n┌─────────────────────────────────────────┐');
      console.log('│  🚀 AI Infrastructure Agent Server     │');
      console.log('├─────────────────────────────────────────┤');
      console.log(`│  Environment: ${config.env.padEnd(26)}│`);
      console.log(`│  Port:        ${config.port.toString().padEnd(26)}│`);
      console.log(`│  DRY_RUN:     ${(config.dryRun ? 'ENABLED' : 'DISABLED').padEnd(26)}│`);
      console.log(`│  MongoDB:     Connected                  │`);
      console.log(`│  Socket.IO:   Active                     │`);
      console.log('└─────────────────────────────────────────┘\n');
      
      if (config.dryRun) {
        console.log('⚠️  Running in DRY_RUN mode - no actual AWS resources will be created\n');
      }
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

/**
 * Graceful Shutdown
 */
async function gracefulShutdown(signal) {
  logger.info(`Received ${signal}, starting graceful shutdown...`);

  // Stop accepting new connections
  httpServer.close(async () => {
    logger.info('HTTP server closed');

    try {
      // Close database connection
      await mongoose.connection.close();
      logger.info('MongoDB connection closed');

      logger.info('Graceful shutdown completed');
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  });

  // Force shutdown after 30 seconds
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
}

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection:', { reason, promise });
});

// Start the server
startServer();

export default app;