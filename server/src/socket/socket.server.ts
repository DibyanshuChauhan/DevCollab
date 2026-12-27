import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { ENV } from '../config/env.js';
import { verifyAccessToken } from '../services/token.service.js';
import { logger } from '../config/logger.js';
import { ProjectMember } from '../models/ProjectMember.js';

let io: SocketIOServer | null = null;

export const initSocketServer = (httpServer: HttpServer): SocketIOServer => {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: ENV.CLIENT_URL,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    },
    pingTimeout: 60000,
  });

  // Socket authentication middleware
  io.use(async (socket: Socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication token missing'));
      }

      const decoded = verifyAccessToken(token);
      (socket as any).userId = decoded.userId;
      (socket as any).userEmail = decoded.email;
      (socket as any).platformRole = decoded.platformRole;

      next();
    } catch (err: any) {
      logger.warn(`Socket authentication error: ${err.message}`);
      next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userId = (socket as any).userId;
    logger.debug(`Socket connected: ${socket.id} (User: ${userId})`);

    // Join personal user notification room
    if (userId) {
      socket.join(`user:${userId}`);
    }

    // Join a project room after verifying project membership
    socket.on('project:join', async (projectId: string) => {
      try {
        if (!projectId) return;

        const isMember = await ProjectMember.exists({
          projectId,
          userId,
        });

        // Or if platform admin
        const isAdmin = (socket as any).platformRole === 'ADMIN';

        if (isMember || isAdmin) {
          socket.join(`project:${projectId}`);
          logger.debug(`Socket ${socket.id} joined project room: project:${projectId}`);
        } else {
          socket.emit('error', { message: 'Unauthorized project subscription' });
        }
      } catch (err: any) {
        logger.error(`Error joining project room: ${err.message}`);
      }
    });

    // Leave a project room
    socket.on('project:leave', (projectId: string) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
        logger.debug(`Socket ${socket.id} left project room: project:${projectId}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = (): SocketIOServer | null => {
  return io;
};

export const emitToUser = (userId: string, event: string, data: any): void => {
  if (io) {
    io.to(`user:${userId}`).emit(event, data);
  }
};

export const emitToProject = (projectId: string, event: string, data: any): void => {
  if (io) {
    io.to(`project:${projectId}`).emit(event, data);
  }
};
