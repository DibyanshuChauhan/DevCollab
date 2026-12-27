import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../types/index.js';
import { User } from '../models/User.js';
import { Task } from '../models/Task.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError } from '../utils/errors.js';

export const getCurrentUserProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findById(req.user!._id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    sendSuccess(res, 'Profile retrieved', { user });
  } catch (error) {
    next(error);
  }
};

export const updateCurrentUserProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, bio, skills, githubUrl, portfolioUrl, avatar } = req.body;

    const user = await User.findById(req.user!._id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (name) user.name = name;
    if (bio !== undefined) user.bio = bio;
    if (skills !== undefined) user.skills = skills;
    if (githubUrl !== undefined) user.githubUrl = githubUrl;
    if (portfolioUrl !== undefined) user.portfolioUrl = portfolioUrl;
    if (avatar !== undefined) user.avatar = avatar;

    await user.save();

    sendSuccess(res, 'Profile updated successfully', { user });
  } catch (error) {
    next(error);
  }
};

export const getUserById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Projects this user participates in
    const memberships = await ProjectMember.find({ userId: user._id })
      .populate('projectId', 'name slug description status visibility')
      .lean();

    const projects = memberships.map((m: any) => ({
      ...m.projectId,
      memberRole: m.role,
      joinedAt: m.joinedAt,
    }));

    // Completed tasks count
    const completedTasksCount = await Task.countDocuments({
      assigneeId: user._id,
      status: 'DONE',
    });

    // Recent activity
    const recentActivities = await ActivityLog.find({ actorId: user._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    sendSuccess(res, 'User profile retrieved', {
      user,
      stats: {
        projectsCount: memberships.length,
        completedTasksCount,
      },
      projects,
      recentActivities,
    });
  } catch (error) {
    next(error);
  }
};
