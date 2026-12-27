import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Project } from '../models/Project.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { Task } from '../models/Task.js';
import { CodeReview } from '../models/CodeReview.js';
import { CodeSnippet } from '../models/CodeSnippet.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Invitation } from '../models/Invitation.js';
import { AuthenticatedRequest } from '../types/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { logActivity } from '../services/activity.service.js';

export const createProject = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, description, repositoryUrl, visibility, status } = req.body;
    const userId = req.user!._id;

    // Generate unique slug
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
    const uniqueSuffix = Date.now().toString(36);
    const slug = `${baseSlug}-${uniqueSuffix}`;

    const project = await Project.create({
      name,
      slug,
      description,
      repositoryUrl,
      visibility,
      status,
      ownerId: userId,
    });

    // Automatically add creator as OWNER
    await ProjectMember.create({
      projectId: project._id,
      userId,
      role: 'OWNER',
    });

    await logActivity({
      projectId: project._id,
      actorId: userId,
      action: 'PROJECT_CREATED',
      entityType: 'PROJECT',
      entityId: project._id,
      metadata: { projectName: project.name },
    });

    sendSuccess(res, 'Project created successfully', { project }, 201);
  } catch (error) {
    next(error);
  }
};

export const getProjects = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!._id;
    const { search, status, page = 1, limit = 20 } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    let projectIds: Types.ObjectId[] = [];

    if (req.user?.platformRole === 'ADMIN') {
      // Platform admin can view all projects
      const allProjects = await Project.find({}, '_id').lean();
      projectIds = allProjects.map((p) => p._id as Types.ObjectId);
    } else {
      // Fetch project IDs where user is a member
      const userMemberships = await ProjectMember.find({ userId }, 'projectId').lean();
      projectIds = userMemberships.map((m) => m.projectId as Types.ObjectId);
    }

    const query: any = { _id: { $in: projectIds } };

    if (status) {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search as string, $options: 'i' } },
        { description: { $regex: search as string, $options: 'i' } },
      ];
    }

    const total = await Project.countDocuments(query);
    const projects = await Project.find(query)
      .populate('ownerId', 'name email avatar')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    // Attach user role and member count to each project
    const enhancedProjects = await Promise.all(
      projects.map(async (project) => {
        const member = await ProjectMember.findOne({
          projectId: project._id,
          userId,
        }).lean();
        const memberCount = await ProjectMember.countDocuments({
          projectId: project._id,
        });
        const taskCount = await Task.countDocuments({ projectId: project._id });
        return {
          ...project,
          currentUserRole: member ? member.role : req.user?.platformRole === 'ADMIN' ? 'OWNER' : 'VIEWER',
          memberCount,
          taskCount,
        };
      })
    );

    sendSuccess(
      res,
      'Projects fetched successfully',
      { projects: enhancedProjects },
      200,
      {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      }
    );
  } catch (error) {
    next(error);
  }
};

export const getProjectById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId).populate('ownerId', 'name email avatar');

    if (!project) {
      throw new NotFoundError('Project not found');
    }

    const memberCount = await ProjectMember.countDocuments({ projectId: project._id });
    const taskCount = await Task.countDocuments({ projectId: project._id });
    const reviewCount = await CodeReview.countDocuments({ projectId: project._id });
    const snippetCount = await CodeSnippet.countDocuments({ projectId: project._id });

    sendSuccess(res, 'Project retrieved successfully', {
      project: {
        ...project.toObject(),
        currentUserRole: req.projectMember?.role || 'VIEWER',
        counts: {
          members: memberCount,
          tasks: taskCount,
          reviews: reviewCount,
          snippets: snippetCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateProject = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const { name, description, repositoryUrl, visibility, status } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    if (name) project.name = name;
    if (description !== undefined) project.description = description;
    if (repositoryUrl !== undefined) project.repositoryUrl = repositoryUrl;
    if (visibility) project.visibility = visibility;
    if (status) project.status = status;

    await project.save();

    await logActivity({
      projectId: project._id,
      actorId: req.user!._id,
      action: 'PROJECT_UPDATED',
      entityType: 'PROJECT',
      entityId: project._id,
      metadata: { updatedFields: Object.keys(req.body) },
    });

    sendSuccess(res, 'Project updated successfully', { project });
  } catch (error) {
    next(error);
  }
};

export const archiveProject = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    project.status = 'ARCHIVED';
    await project.save();

    await logActivity({
      projectId: project._id,
      actorId: req.user!._id,
      action: 'PROJECT_ARCHIVED',
      entityType: 'PROJECT',
      entityId: project._id,
    });

    sendSuccess(res, 'Project archived successfully', { project });
  } catch (error) {
    next(error);
  }
};

export const unarchiveProject = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    project.status = 'ACTIVE';
    await project.save();

    await logActivity({
      projectId: project._id,
      actorId: req.user!._id,
      action: 'PROJECT_UNARCHIVED',
      entityType: 'PROJECT',
      entityId: project._id,
    });

    sendSuccess(res, 'Project unarchived successfully', { project });
  } catch (error) {
    next(error);
  }
};

export const deleteProject = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Cascade delete project dependencies
    await Promise.all([
      Project.findByIdAndDelete(projectId),
      ProjectMember.deleteMany({ projectId }),
      Task.deleteMany({ projectId }),
      CodeReview.deleteMany({ projectId }),
      CodeSnippet.deleteMany({ projectId }),
      ActivityLog.deleteMany({ projectId }),
      Invitation.deleteMany({ projectId }),
    ]);

    sendSuccess(res, 'Project and related data deleted successfully');
  } catch (error) {
    next(error);
  }
};
