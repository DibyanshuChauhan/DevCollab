import { Request } from 'express';
import { Types } from 'mongoose';

export type PlatformRole = 'USER' | 'ADMIN';

export type ProjectRole = 'OWNER' | 'MAINTAINER' | 'DEVELOPER' | 'VIEWER';

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'CHANGES_REQUESTED';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

export type ProjectVisibility = 'PRIVATE' | 'PUBLIC';

export type ProjectStatus = 'ACTIVE' | 'ARCHIVED' | 'COMPLETED';

export type NotificationType =
  | 'PROJECT_INVITATION'
  | 'TASK_ASSIGNED'
  | 'TASK_DEADLINE'
  | 'TASK_UPDATED'
  | 'TASK_COMMENT'
  | 'REVIEW_ASSIGNED'
  | 'REVIEW_FEEDBACK'
  | 'REVIEW_STATUS_CHANGED';

export type ActivityAction =
  | 'PROJECT_CREATED'
  | 'PROJECT_UPDATED'
  | 'PROJECT_ARCHIVED'
  | 'PROJECT_UNARCHIVED'
  | 'MEMBER_JOINED'
  | 'MEMBER_REMOVED'
  | 'MEMBER_ROLE_CHANGED'
  | 'TASK_CREATED'
  | 'TASK_ASSIGNED'
  | 'TASK_STATUS_CHANGED'
  | 'TASK_UPDATED'
  | 'TASK_COMPLETED'
  | 'TASK_DELETED'
  | 'COMMENT_ADDED'
  | 'REVIEW_REQUESTED'
  | 'REVIEW_APPROVED'
  | 'REVIEW_CHANGES_REQUESTED'
  | 'REVIEW_COMMENT_ADDED'
  | 'SNIPPET_CREATED'
  | 'SNIPPET_UPDATED'
  | 'SNIPPET_DELETED';

export interface TokenPayload {
  userId: string;
  email: string;
  platformRole: PlatformRole;
}

export interface AuthenticatedRequest extends Request {
  user?: {
    _id: Types.ObjectId;
    id: string;
    email: string;
    name: string;
    platformRole: PlatformRole;
    isActive: boolean;
  };
  projectMember?: {
    _id: Types.ObjectId;
    projectId: Types.ObjectId;
    userId: Types.ObjectId;
    role: ProjectRole;
  };
}
