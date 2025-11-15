import { Server } from 'socket.io';
import logger from './logger.js';

let io = null;

/**
 * Initialize Socket.IO server
 */
export function initializeSocket(httpServer, corsOptions) {
  io = new Server(httpServer, {
    cors: corsOptions
  });

  io.on('connection', (socket) => {
    logger.info('Client connected', { socketId: socket.id });

    // Subscribe to execution logs for a specific plan
    socket.on('subscribe:execution', (planId) => {
      const room = `execution:${planId}`;
      socket.join(room);
      logger.info('Client subscribed to execution', { socketId: socket.id, planId });
    });

    // Unsubscribe from execution logs
    socket.on('unsubscribe:execution', (planId) => {
      const room = `execution:${planId}`;
      socket.leave(room);
      logger.info('Client unsubscribed from execution', { socketId: socket.id, planId });
    });

    socket.on('disconnect', () => {
      logger.info('Client disconnected', { socketId: socket.id });
    });
  });

  logger.info('Socket.IO server initialized');
  return io;
}

/**
 * Get Socket.IO instance
 */
export function getIO() {
  if (!io) {
    throw new Error('Socket.IO not initialized. Call initializeSocket first.');
  }
  return io;
}

/**
 * Emit execution log to subscribers
 */
export function emitExecutionLog(planId, logData) {
  if (!io) return;
  
  const room = `execution:${planId}`;
  io.to(room).emit('execution:log', logData);
  
  logger.debug('Emitted execution log', { planId, room });
}

/**
 * Emit execution status update
 */
export function emitExecutionStatus(planId, statusData) {
  if (!io) return;
  
  const room = `execution:${planId}`;
  io.to(room).emit('execution:status', statusData);
  
  logger.debug('Emitted execution status', { planId, status: statusData.status });
}

/**
 * Emit resource update
 */
export function emitResourceUpdate(resourceData) {
  if (!io) return;
  
  io.emit('resource:update', resourceData);
  logger.debug('Emitted resource update', { resourceId: resourceData.resource_id });
}

export default {
  initializeSocket,
  getIO,
  emitExecutionLog,
  emitExecutionStatus,
  emitResourceUpdate
};