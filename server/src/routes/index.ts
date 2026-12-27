import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import projectRoutes from './project.routes.js';
import teamRoutes from './team.routes.js';
import taskRoutes from './task.routes.js';
import commentRoutes from './comment.routes.js';
import reviewRoutes from './review.routes.js';
import snippetRoutes from './snippet.routes.js';
import notificationRoutes from './notification.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import adminRoutes from './admin.routes.js';

const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/projects', projectRoutes);
apiRouter.use('/', teamRoutes);
apiRouter.use('/', taskRoutes);
apiRouter.use('/', commentRoutes);
apiRouter.use('/', reviewRoutes);
apiRouter.use('/', snippetRoutes);
apiRouter.use('/notifications', notificationRoutes);
apiRouter.use('/dashboard', dashboardRoutes);
apiRouter.use('/admin', adminRoutes);

// Health check endpoint
apiRouter.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

export default apiRouter;
