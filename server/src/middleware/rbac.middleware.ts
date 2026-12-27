import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { AuthenticatedRequest, PlatformRole, ProjectRole } from '../types/index.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { Project } from '../models/Project.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';

const roleHierarchy: Record<ProjectRole, number> = {
  OWNER: 4,
  MAINTAINER: 3,
  DEVELOPER: 2,
  VIEWER: 1,
};

export const requirePlatformRole = (allowedRoles: PlatformRole[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new ForbiddenError('Authentication required'));
    }

    if (!allowedRoles.includes(req.user.platformRole)) {
      return next(
        new ForbiddenError(
          `Access denied. Requires one of: ${allowedRoles.join(', ')} platform privileges.`
        )
      );
    }

    next();
  };
};

export const requireProjectMember = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const projectId = req.params.projectId || req.body.projectId;

    if (!projectId || !Types.ObjectId.isValid(projectId)) {
      throw new NotFoundError('Invalid or missing Project ID');
    }

    const project = await Project.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Platform ADMIN has administrative oversight
    if (req.user?.platformRole === 'ADMIN') {
      req.projectMember = {
        _id: new Types.ObjectId(),
        projectId: project._id as any,
        userId: req.user._id as any,
        role: 'OWNER',
      };
      return next();
    }

    const member = await ProjectMember.findOne({
      projectId: project._id,
      userId: req.user?._id,
    });

    if (!member) {
      // If project is public, viewer access might be granted, but DevCollab default is private project access
      throw new ForbiddenError('You are not a member of this project');
    }

    req.projectMember = {
      _id: member._id as any,
      projectId: member.projectId,
      userId: member.userId,
      role: member.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};

export const requireProjectRole = (minimumRole: ProjectRole) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.projectMember) {
      return next(new ForbiddenError('Project membership required'));
    }

    const userRoleWeight = roleHierarchy[req.projectMember.role] || 0;
    const requiredRoleWeight = roleHierarchy[minimumRole] || 0;

    if (userRoleWeight < requiredRoleWeight) {
      return next(
        new ForbiddenError(
          `Forbidden: Action requires at least '${minimumRole}' project role. Your current role is '${req.projectMember.role}'.`
        )
      );
    }

    next();
  };
};
