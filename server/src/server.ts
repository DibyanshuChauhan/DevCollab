import http from 'http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { initSocketServer } from './socket/socket.server.js';
import { logger } from './config/logger.js';
import { ENV } from './config/env.js';

const startServer = async () => {
  try {
    // 1. Connect database
    await connectDatabase();

    // 2. Create Express app and HTTP server
    const app = createApp();
    const server = http.createServer(app);

    // 3. Initialize Socket.IO
    initSocketServer(server);

    // 4. Start HTTP Server
    server.listen(ENV.PORT, () => {
      logger.info(`DevCollab server running in [${ENV.NODE_ENV}] mode on port: ${ENV.PORT}`);
      logger.info(`API Base URL: http://localhost:${ENV.PORT}/api/v1`);
      logger.info(`WebSocket server initialized and ready for connections`);
    });

    // Graceful shutdown handling
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        logger.info('HTTP server closed');
        await disconnectDatabase();
        process.exit(0);
      });

      // Force exit after 10s timeout
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error: any) {
    logger.error(`Server startup failed: ${error.message}`);
    process.exit(1);
  }
};

startServer();
