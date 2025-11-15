// server/src/utils/socket.js
import { Server as SocketServer } from 'socket.io';
let io = null;

/**
 * Initialize Socket.IO with the given HTTP server.
 * Call this from your index.js after you create the http server.
 */
export function initSocket(httpServer, options = {}) {
  if (io) return io;
  io = new SocketServer(httpServer, {
    cors: options.cors || { origin: '*' },
    ...options
  });

  io.on('connection', (socket) => {
    // Optionally implement auth here via token handshake
    socket.on('join', (room) => {
      socket.join(room);
    });
    socket.on('leave', (room) => {
      socket.leave(room);
    });
  });

  return io;
}

/**
 * Emit a single execution log object to clients listening for planId
 */
export function emitExecutionLog(planId, log) {
  if (!io) return;
  io.to(String(planId)).emit('execution_log', log);
}

/**
 * Emit execution status (progress / state)
 */
export function emitExecutionStatus(planId, status) {
  if (!io) return;
  io.to(String(planId)).emit('execution_status', status);
}

export default {
  initSocket,
  emitExecutionLog,
  emitExecutionStatus
};
