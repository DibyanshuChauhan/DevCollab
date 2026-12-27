import { Types } from 'mongoose';
import { ActivityLog, IActivityLog } from '../models/ActivityLog.js';
import { ActivityAction } from '../types/index.js';
import { emitToProject } from '../socket/socket.server.js';
import { logger } from '../config/logger.js';

interface LogActivityParams {
  projectId: Types.ObjectId | string;
  actorId: Types.ObjectId | string;
  action: ActivityAction;
  entityType: string;
  entityId?: Types.ObjectId | string;
  metadata?: Record<string, any>;
}

export const logActivity = async (params: LogActivityParams): Promise<IActivityLog | null> => {
  try {
    const activity = await ActivityLog.create({
      projectId: params.projectId,
      actorId: params.actorId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata || {},
    });

    const populated = await activity.populate('actorId', 'name email avatar');

    emitToProject(params.projectId.toString(), 'activity:new', populated);

    return populated;
  } catch (err: any) {
    logger.error(`Failed to log activity: ${err.message}`);
    return null;
  }
};
