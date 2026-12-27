import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Project } from '../models/Project.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { Task } from '../models/Task.js';
import { CodeReview } from '../models/CodeReview.js';
import { Notification } from '../models/Notification.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { AuthenticatedRequest } from '../types/index.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getDashboardOverview = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!._id;

    // Get user's projects
    const memberships = await ProjectMember.find({ userId }).lean();
    const projectIds = memberships.map((m) => m.projectId);

    // Projects count
    const [totalProjects, ownedProjects] = await Promise.all([
      memberships.length,
      Project.countDocuments({ ownerId: userId }),
    ]);
    const participatingProjects = totalProjects - ownedProjects;

    // Task counts
    const [
      assignedTasksCount,
      todoTasksCount,
      inProgressTasksCount,
      inReviewTasksCount,
      completedTasksCount,
    ] = await Promise.all([
      Task.countDocuments({ assigneeId: userId }),
      Task.countDocuments({ assigneeId: userId, status: 'TODO' }),
      Task.countDocuments({ assigneeId: userId, status: 'IN_PROGRESS' }),
      Task.countDocuments({ assigneeId: userId, status: 'IN_REVIEW' }),
      Task.countDocuments({ assigneeId: userId, status: 'DONE' }),
    ]);

    // Pending code reviews assigned to me or in my projects
    const pendingReviewsCount = await CodeReview.countDocuments({
      projectId: { $in: projectIds },
      status: 'PENDING',
      reviewerId: userId,
    });

    // Recent notifications (top 5)
    const recentNotifications = await Notification.find({ userId })
      .populate('projectId', 'name slug')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    // Recent project activities across user's projects (top 8)
    const recentActivities = await ActivityLog.find({ projectId: { $in: projectIds } })
      .populate('actorId', 'name email avatar')
      .populate('projectId', 'name slug')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    // Recently accessed / updated projects (top 4)
    const recentProjects = await Project.find({ _id: { $in: projectIds } })
      .populate('ownerId', 'name email avatar')
      .sort({ updatedAt: -1 })
      .limit(4)
      .lean();

    const enhancedRecentProjects = await Promise.all(
      recentProjects.map(async (p) => {
        const memberCount = await ProjectMember.countDocuments({ projectId: p._id });
        const taskCount = await Task.countDocuments({ projectId: p._id });
        const member = memberships.find(
          (m) => m.projectId.toString() === p._id.toString()
        );
        return {
          ...p,
          memberCount,
          taskCount,
          currentUserRole: member ? member.role : 'VIEWER',
        };
      })
    );

    sendSuccess(res, 'Dashboard overview fetched successfully', {
      stats: {
        totalProjects,
        ownedProjects,
        participatingProjects: Math.max(0, participatingProjects),
        assignedTasks: assignedTasksCount,
        pendingTasks: todoTasksCount + inProgressTasksCount + inReviewTasksCount,
        completedTasks: completedTasksCount,
        pendingReviews: pendingReviewsCount,
      },
      taskStatusSummary: [
        { name: 'To Do', value: todoTasksCount, color: '#94a3b8' },
        { name: 'In Progress', value: inProgressTasksCount, color: '#38bdf8' },
        { name: 'In Review', value: inReviewTasksCount, color: '#fbbf24' },
        { name: 'Completed', value: completedTasksCount, color: '#34d399' },
      ],
      recentProjects: enhancedRecentProjects,
      recentNotifications,
      recentActivities,
    });
  } catch (error) {
    next(error);
  }
};

export const getDashboardAnalytics = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!._id;
    const memberships = await ProjectMember.find({ userId }).lean();
    const projectIds = memberships.map((m) => m.projectId);

    // Priority breakdown
    const [lowCount, mediumCount, highCount, urgentCount] = await Promise.all([
      Task.countDocuments({ projectId: { $in: projectIds }, priority: 'LOW' }),
      Task.countDocuments({ projectId: { $in: projectIds }, priority: 'MEDIUM' }),
      Task.countDocuments({ projectId: { $in: projectIds }, priority: 'HIGH' }),
      Task.countDocuments({ projectId: { $in: projectIds }, priority: 'URGENT' }),
    ]);

    // Tasks grouped by project for bar chart
    const projectTaskDistribution = await Promise.all(
      memberships.slice(0, 5).map(async (m) => {
        const project = await Project.findById(m.projectId).lean();
        if (!project) return null;
        const [total, done] = await Promise.all([
          Task.countDocuments({ projectId: project._id }),
          Task.countDocuments({ projectId: project._id, status: 'DONE' }),
        ]);
        return {
          name: project.name.length > 12 ? `${project.name.slice(0, 10)}...` : project.name,
          totalTasks: total,
          completedTasks: done,
        };
      })
    );

    sendSuccess(res, 'Analytics fetched successfully', {
      priorityBreakdown: [
        { name: 'Low', count: lowCount, color: '#64748b' },
        { name: 'Medium', count: mediumCount, color: '#3b82f6' },
        { name: 'High', count: highCount, color: '#f97316' },
        { name: 'Urgent', count: urgentCount, color: '#ef4444' },
      ],
      projectDistribution: projectTaskDistribution.filter(Boolean),
    });
  } catch (error) {
    next(error);
  }
};
