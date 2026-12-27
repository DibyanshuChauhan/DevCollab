import { Response, NextFunction } from 'express';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { ProjectMember } from '../models/ProjectMember.js';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { Invitation } from '../models/Invitation.js';
import { AuthenticatedRequest } from '../types/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors.js';
import { logActivity } from '../services/activity.service.js';
import { createNotification } from '../services/notification.service.js';
import { ENV } from '../config/env.js';

const hashInvitationToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

export const getProjectMembers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;

    const members = await ProjectMember.find({ projectId })
      .populate('userId', 'name email avatar bio skills')
      .sort({ joinedAt: 1 })
      .lean();

    sendSuccess(res, 'Members fetched successfully', { members });
  } catch (error) {
    next(error);
  }
};

export const createInvitation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;
    const { email, role } = req.body;
    const invitedBy = req.user!._id;

    const project = await Project.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Check if target user is already a member
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      const alreadyMember = await ProjectMember.findOne({
        projectId,
        userId: existingUser._id,
      });
      if (alreadyMember) {
        throw new ConflictError('User is already a member of this project');
      }
    }

    // Check for existing pending invitation
    const pendingInvitation = await Invitation.findOne({
      projectId,
      email: email.toLowerCase(),
      status: 'PENDING',
      expiresAt: { $gt: new Date() },
    });

    if (pendingInvitation) {
      throw new ConflictError('A pending invitation has already been sent to this email address');
    }

    // Generate secure raw invitation token (64 hex characters)
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashInvitationToken(rawToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiration

    const invitation = await Invitation.create({
      projectId,
      email: email.toLowerCase(),
      role: role || 'DEVELOPER',
      tokenHash,
      invitedBy,
      status: 'PENDING',
      expiresAt,
    });

    const inviteLink = `${ENV.CLIENT_URL}/invitations/accept?token=${rawToken}`;

    // If invited user is registered in the system, send in-app notification
    if (existingUser) {
      await createNotification({
        userId: existingUser._id,
        projectId: project._id,
        type: 'PROJECT_INVITATION',
        title: 'Project Invitation',
        message: `You were invited to join "${project.name}" as a ${role || 'DEVELOPER'}.`,
        relatedResource: {
          entityType: 'INVITATION',
          entityId: invitation._id.toString(),
          url: inviteLink,
        },
      });
    }

    sendSuccess(
      res,
      'Invitation created successfully',
      {
        invitation: {
          id: invitation._id,
          email: invitation.email,
          role: invitation.role,
          status: invitation.status,
          expiresAt: invitation.expiresAt,
          inviteLink,
        },
      },
      201
    );
  } catch (error) {
    next(error);
  }
};

export const getProjectInvitations = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId } = req.params;

    const invitations = await Invitation.find({
      projectId,
      status: 'PENDING',
      expiresAt: { $gt: new Date() },
    })
      .populate('invitedBy', 'name email avatar')
      .sort({ createdAt: -1 })
      .lean();

    sendSuccess(res, 'Pending invitations fetched', { invitations });
  } catch (error) {
    next(error);
  }
};

export const revokeInvitation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId, invitationId } = req.params;

    const invitation = await Invitation.findOne({
      _id: invitationId,
      projectId,
      status: 'PENDING',
    });

    if (!invitation) {
      throw new NotFoundError('Pending invitation not found');
    }

    invitation.status = 'REVOKED';
    await invitation.save();

    sendSuccess(res, 'Invitation revoked successfully');
  } catch (error) {
    next(error);
  }
};

export const acceptInvitation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { token } = req.body;
    const userId = req.user!._id;
    const userEmail = req.user!.email;

    if (!token) {
      throw new BadRequestError('Invitation token is required');
    }

    const tokenHash = hashInvitationToken(token);

    const invitation = await Invitation.findOne({
      tokenHash,
      status: 'PENDING',
      expiresAt: { $gt: new Date() },
    }).populate('projectId', 'name slug');

    if (!invitation) {
      throw new BadRequestError('Invitation link is invalid, expired or already accepted');
    }

    // Optional email check: warn if accepting user email differs from invited email
    if (invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
      throw new ForbiddenError(
        `This invitation was addressed to ${invitation.email}. You are currently logged in as ${userEmail}.`
      );
    }

    // Check if user is already a member
    const existingMember = await ProjectMember.findOne({
      projectId: invitation.projectId,
      userId,
    });

    if (existingMember) {
      invitation.status = 'ACCEPTED';
      invitation.acceptedAt = new Date();
      await invitation.save();
      sendSuccess(res, 'You are already a member of this project', {
        projectId: invitation.projectId,
      });
      return;
    }

    // Add user as project member
    const newMember = await ProjectMember.create({
      projectId: invitation.projectId,
      userId,
      role: invitation.role,
      joinedAt: new Date(),
    });

    // Mark invitation accepted
    invitation.status = 'ACCEPTED';
    invitation.acceptedAt = new Date();
    await invitation.save();

    await logActivity({
      projectId: invitation.projectId,
      actorId: userId,
      action: 'MEMBER_JOINED',
      entityType: 'MEMBER',
      entityId: newMember._id,
      metadata: { role: invitation.role, email: userEmail },
    });

    sendSuccess(res, 'Invitation accepted successfully! Welcome to the project.', {
      projectId: invitation.projectId,
      role: invitation.role,
    });
  } catch (error) {
    next(error);
  }
};

export const updateMemberRole = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId, memberId } = req.params;
    const { role } = req.body;

    const member = await ProjectMember.findOne({ _id: memberId, projectId });
    if (!member) {
      throw new NotFoundError('Project member not found');
    }

    // If current role is OWNER, ensure there's at least one other OWNER before demoting
    if (member.role === 'OWNER' && role !== 'OWNER') {
      const ownerCount = await ProjectMember.countDocuments({
        projectId,
        role: 'OWNER',
      });
      if (ownerCount <= 1) {
        throw new BadRequestError(
          'Cannot demote the only project Owner. Transfer ownership or appoint another Owner first.'
        );
      }
    }

    const previousRole = member.role;
    member.role = role;
    await member.save();

    await logActivity({
      projectId: new Types.ObjectId(projectId as string),
      actorId: req.user!._id,
      action: 'MEMBER_ROLE_CHANGED',
      entityType: 'MEMBER',
      entityId: member._id as Types.ObjectId,
      metadata: { previousRole, newRole: role, targetUserId: member.userId },
    });

    sendSuccess(res, 'Member role updated successfully', { member });
  } catch (error) {
    next(error);
  }
};

export const removeMember = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { projectId, memberId } = req.params;

    const member = await ProjectMember.findOne({ _id: memberId, projectId });
    if (!member) {
      throw new NotFoundError('Project member not found');
    }

    // Prevent removing last owner
    if (member.role === 'OWNER') {
      const ownerCount = await ProjectMember.countDocuments({
        projectId,
        role: 'OWNER',
      });
      if (ownerCount <= 1) {
        throw new BadRequestError(
          'Cannot remove the last project Owner. Transfer ownership first.'
        );
      }
    }

    await ProjectMember.findByIdAndDelete(member._id);

    await logActivity({
      projectId: new Types.ObjectId(projectId as string),
      actorId: req.user!._id,
      action: 'MEMBER_REMOVED',
      entityType: 'MEMBER',
      entityId: member._id as Types.ObjectId,
      metadata: { removedUserId: member.userId },
    });

    sendSuccess(res, 'Member removed from project successfully');
  } catch (error) {
    next(error);
  }
};
